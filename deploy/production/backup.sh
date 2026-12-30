#!/usr/bin/env bash
set -euo pipefail
umask 077

source "$(dirname -- "${BASH_SOURCE[0]}")/operatiuni.sh"

if (( $# < 1 )); then
  printf '%s\n' 'Folosește backup.sh creeaza | creeaza-pereche | verifica <copie> | restaureaza-test <copie> | roteste <copie> confirma-restore-si-export.' >&2
  exit 64
fi
operatie=$1
shift

cheie=/etc/ubook/backup.passphrase
[[ -f "$cheie" && ! -L "$cheie" && "$(stat -c '%u:%a' "$cheie")" == 0:600 ]] ||
  eroare 'Cheia backupului trebuie să fie a utilizatorului root și să aibă modul 0600.'
gpg_operatie() {
  gpg --homedir "$(dirname -- "$cheie")" --no-options --batch --quiet --pinentry-mode loopback --passphrase-file "$cheie" "$@"
}
descifreaza() {
  gpg_operatie --decrypt -- "$1"
}

verifica() {
  local copie=$1 suma
  [[ -f "$copie" && ! -L "$copie" && -f "$copie.sha256" && ! -L "$copie.sha256" ]] ||
    eroare 'Copia și fișierul ei SHA-256 trebuie să fie fișiere locale.'
  read -r suma < "$copie.sha256"
  [[ "$suma" =~ ^[0-9a-f]{64}$ ]] || eroare 'Fișierul SHA-256 are format nevalid.'
  printf '%s  %s\n' "$suma" "$copie" | sha256sum --check --status ||
    eroare 'Suma SHA-256 a copiei este diferită.'
  if [[ "$copie" == *.tar.gpg ]]; then
    descifreaza "$copie" | python3 "$director_productie/copie-pereche.py" verifica
  else
    descifreaza "$copie" | gzip --test
  fi
}

referinte_imagini() {
  local prezent
  prezent=$("$@" --execute="SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='ListingImage'")
  if [[ "$prezent" == 1 ]]; then
    "$@" --execute='SELECT `key`, bytes FROM ListingImage ORDER BY BINARY `key`'
  fi
}

sql_productie() {
  compose_pentru "$manifest" exec -T mysql sh -ec '
    export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"
    exec mysql --user=root --batch --skip-column-names "$MYSQL_DATABASE" "$@"
  ' sh "$@"
}

sql_verificare() {
  docker exec "$id" mysql --user=root --batch --skip-column-names ubook_verificare "$@"
}

dump_productie() {
  compose_pentru "$manifest" exec -T mysql sh -ec '
    export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"
    exec mysqldump --user=root --single-transaction --quick --no-tablespaces "$MYSQL_DATABASE"
  '
}

limita_copie() {
  local disponibil
  disponibil=$(df -Pk "$director_date" | awk 'NR==2 {print $4}')
  [[ "$disponibil" =~ ^[0-9]+$ ]] && (( disponibil > 1048576 )) ||
    eroare 'Spațiul disponibil nu permite păstrarea rezervei EBS de 1 GiB.'
  # Bash măsoară limita fișierelor în blocuri. Limita afectează numai procesul care scrie copia.
  ulimit -f "$((disponibil - 1048576))"
}

curata_pereche() {
  local cod=$?
  trap - EXIT
  if [[ "$reporneste_api" == 1 ]]; then
    compose_pentru "$manifest" start api >/dev/null || cod=1
  fi
  if [[ -n "$director_temporar" ]]; then
    rm -rf -- "$director_temporar"
  fi
  exit "$cod"
}

case "$operatie" in
  creeaza)
    (( $# == 0 )) || eroare 'Operația creeaza nu primește parametri.'
    verifica_datele
    blocheaza_operatiuni
    manifest=${UBOOK_MANIFEST:-$versiune_activa}
    [[ -f "$manifest" && -d "$director_date/backups" && ! -L "$director_date/backups" ]] ||
      eroare 'Lipsește manifestul sau directorul persistent de backup.'
    director_temporar=$(mktemp -d "$director_date/backups/.copie.XXXXXX")
    trap 'unlink "$director_temporar/copie" 2>/dev/null || true; unlink "$director_temporar/suma" 2>/dev/null || true; rmdir "$director_temporar"' EXIT
    instant=$(date -u +%Y%m%dT%H%M%SZ)
    copie="$director_date/backups/ubook-$instant-${director_temporar##*.}.sql.gz.gpg"
    dump_productie | gzip -c | gpg_operatie --cipher-algo AES256 --symmetric --output "$director_temporar/copie"
    descifreaza "$director_temporar/copie" | gzip --test
    sha256sum < "$director_temporar/copie" | cut -d ' ' -f 1 > "$director_temporar/suma"
    mv -- "$director_temporar/copie" "$copie"
    mv -- "$director_temporar/suma" "$copie.sha256"
    printf 'Copie criptată verificată: %s\n' "$copie"
    ;;
  creeaza-pereche)
    (( $# == 0 )) || eroare 'Operația creeaza-pereche nu primește parametri.'
    verifica_datele
    blocheaza_operatiuni
    command -v python3 >/dev/null && [[ -f "$director_productie/copie-pereche.py" && ! -L "$director_productie/copie-pereche.py" ]] ||
      eroare 'Lipsesc Python 3 sau utilitarul local pentru copia pereche.'
    manifest=${UBOOK_MANIFEST:-$versiune_activa}
    [[ -f "$manifest" && -d "$director_date/backups" && ! -L "$director_date/backups" &&
       -d "$director_date/imagini" && ! -L "$director_date/imagini" ]] ||
      eroare 'Lipsește manifestul sau unul dintre directoarele persistente.'
    director_temporar=$(mktemp -d "$director_date/backups/.pereche.XXXXXX")
    reporneste_api=0
    trap curata_pereche EXIT
    instant=$(date -u +%Y%m%dT%H%M%SZ)
    copie="$director_date/backups/ubook-$instant-${director_temporar##*.}.tar.gpg"
    api=$(compose_pentru "$manifest" ps -q api)
    if [[ -n "$api" && "$(docker inspect --format '{{.State.Running}}' "$api")" == true ]]; then
      reporneste_api=1
      compose_pentru "$manifest" stop api
    fi
    # Numai API-ul modifică referințele imaginilor. Operatorii opresc și scrierile manuale.
    referinte_imagini sql_productie > "$director_temporar/referinte.tsv"
    dump_productie | (limita_copie; gzip -c > "$director_temporar/baza.sql.gz")
    python3 "$director_productie/copie-pereche.py" creeaza "$director_temporar/referinte.tsv" \
      "$director_temporar/baza.sql.gz" "$director_date/imagini" |
      (limita_copie; gpg_operatie --cipher-algo AES256 --symmetric --output "$director_temporar/copie")
    descifreaza "$director_temporar/copie" | python3 "$director_productie/copie-pereche.py" verifica
    sha256sum < "$director_temporar/copie" | cut -d ' ' -f 1 > "$director_temporar/suma"
    mv -- "$director_temporar/copie" "$copie"
    mv -- "$director_temporar/suma" "$copie.sha256"
    printf 'Copie pereche criptată verificată: %s\n' "$copie"
    ;;
  verifica)
    (( $# == 1 )) || eroare 'Specifică o singură copie criptată.'
    folosita=$(realpath -- "$1")
    verifica "$folosita"
    printf '%s\n' 'Suma, decriptarea și arhiva copiei sunt valide.'
    ;;
  restaureaza-test)
    (( $# == 1 )) || eroare 'Specifică o singură copie criptată.'
    verifica_datele
    blocheaza_operatiuni
    folosita=$(realpath -- "$1")
    verifica "$folosita"
    imagine=$(citeste_config MYSQL_IMAGE)
    [[ "$imagine" =~ ^(docker\.io/library/)?mysql(@sha256:|:8\.4\.[0-9]+@sha256:)[0-9a-f]{64}$ ]] ||
      eroare 'Imaginea MySQL trebuie fixată prin digest.'
    # Containerul de verificare nu are porturi sau rețea și folosește un volum temporar.
    id=$(docker run --detach --network none --env MYSQL_ALLOW_EMPTY_PASSWORD=1 --env MYSQL_DATABASE=ubook_verificare "$imagine")
    restaurare=''
    trap 'docker rm --force --volumes "$id" >/dev/null; if [[ -n "$restaurare" ]]; then rm -rf -- "$restaurare"; fi' EXIT
    pregatit=0
    for incercare in {1..60}; do
      if docker exec "$id" mysqladmin ping --host=127.0.0.1 --silent > /dev/null 2>&1; then
        pregatit=1
        break
      fi
      sleep 2
    done
    [[ "$pregatit" == 1 ]] || eroare 'Baza de verificare nu a pornit la timp.'
    if [[ "$folosita" == *.tar.gpg ]]; then
      restaurare=$(mktemp -d "$director_date/backups/.restaurare.XXXXXX")
      descifreaza "$folosita" | python3 "$director_productie/copie-pereche.py" extrage "$restaurare"
      gzip -dc "$restaurare/baza.sql.gz" | docker exec -i "$id" mysql --user=root ubook_verificare
      referinte_imagini sql_verificare > "$restaurare/mysqli.tsv"
      cmp -s -- "$restaurare/referinte.tsv" "$restaurare/mysqli.tsv" ||
        eroare 'Fișierele restaurate nu corespund referințelor MySQL.'
    else
      descifreaza "$folosita" | gzip -dc | docker exec -i "$id" mysql --user=root ubook_verificare
    fi
    docker exec "$id" mysql --user=root --batch --skip-column-names       --execute="SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='ubook_verificare' AND table_name IN ('Account','Session','_prisma_migrations')" |
      grep -qx 3 || eroare 'Lipsesc tabelele necesare după restaurare.'
    printf '%s\n' 'Restaurarea s-a încheiat în baza izolată.'
    ;;
  roteste)
    (( $# == 2 )) && [[ "$2" == confirma-restore-si-export ]] || eroare 'Confirmă restaurarea și exportul local verificat înainte de rotire.'
    verifica_datele
    blocheaza_operatiuni
    folosita=$(realpath -- "$1")
    verifica "$folosita"
    bash "$director_productie/rotire.sh" "$director_date/backups" "$folosita"
    printf '%s\n' 'Rotirea copiilor expirate s-a încheiat.'
    ;;
  *)
    eroare 'Operație necunoscută pentru backup.'
    ;;
esac
