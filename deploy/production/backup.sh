#!/usr/bin/env bash
set -euo pipefail
umask 077

source "$(dirname -- "${BASH_SOURCE[0]}")/operatiuni.sh"

if (( $# < 1 )); then
  printf '%s\n' 'Folosește backup.sh creeaza | verifica <copie> | restaureaza-test <copie> | roteste <copie> confirma-restore-si-export.' >&2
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
  descifreaza "$copie" | gzip --test
}

case "$operatie" in
  creeaza)
    (( $# == 0 )) || eroare 'Operația creeaza nu primește parametri.'
    verifica_datele
    manifest=${UBOOK_MANIFEST:-$versiune_activa}
    [[ -f "$manifest" && -d "$director_date/backups" && ! -L "$director_date/backups" ]] ||
      eroare 'Lipsește manifestul sau directorul persistent de backup.'
    director_temporar=$(mktemp -d "$director_date/backups/.copie.XXXXXX")
    trap 'unlink "$director_temporar/copie" 2>/dev/null || true; unlink "$director_temporar/suma" 2>/dev/null || true; rmdir "$director_temporar"' EXIT
    instant=$(date -u +%Y%m%dT%H%M%SZ)
    copie="$director_date/backups/ubook-$instant-${director_temporar##*.}.sql.gz.gpg"
    compose_pentru "$manifest" exec -T mysql sh -ec '
      export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"
      exec mysqldump --user=root --single-transaction --quick --no-tablespaces "$MYSQL_DATABASE"
    ' | gzip -c | gpg_operatie --cipher-algo AES256 --symmetric --output "$director_temporar/copie"
    descifreaza "$director_temporar/copie" | gzip --test
    sha256sum < "$director_temporar/copie" | cut -d ' ' -f 1 > "$director_temporar/suma"
    mv -- "$director_temporar/copie" "$copie"
    mv -- "$director_temporar/suma" "$copie.sha256"
    printf 'Copie criptată verificată: %s\n' "$copie"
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
    folosita=$(realpath -- "$1")
    verifica "$folosita"
    imagine=$(citeste_config MYSQL_IMAGE)
    [[ "$imagine" =~ ^(docker\.io/library/)?mysql(@sha256:|:8\.4\.[0-9]+@sha256:)[0-9a-f]{64}$ ]] ||
      eroare 'Imaginea MySQL trebuie fixată prin digest.'
    # Containerul de verificare nu are porturi sau rețea și folosește un volum temporar.
    id=$(docker run --detach --network none --env MYSQL_ALLOW_EMPTY_PASSWORD=1 --env MYSQL_DATABASE=ubook_verificare "$imagine")
    trap 'docker rm --force --volumes "$id" >/dev/null' EXIT
    pregatit=0
    for incercare in {1..60}; do
      if docker exec "$id" mysqladmin ping --host=127.0.0.1 --silent > /dev/null 2>&1; then
        pregatit=1
        break
      fi
      sleep 2
    done
    [[ "$pregatit" == 1 ]] || eroare 'Baza de verificare nu a pornit la timp.'
    descifreaza "$folosita" | gzip -dc | docker exec -i "$id" mysql --user=root ubook_verificare
    docker exec "$id" mysql --user=root --batch --skip-column-names       --execute="SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='ubook_verificare' AND table_name IN ('Account','Session','_prisma_migrations')" |
      grep -qx 3 || eroare 'Lipsesc tabelele necesare după restaurare.'
    printf '%s\n' 'Restaurarea s-a încheiat în baza izolată.'
    ;;
  roteste)
    (( $# == 2 )) && [[ "$2" == confirma-restore-si-export ]] || eroare 'Confirmă restaurarea și exportul local verificat înainte de rotire.'
    verifica_datele
    exec 9>/run/lock/ubook-lansare.lock
    flock -n 9 || eroare 'O altă lansare UBook este în curs.'
    folosita=$(realpath -- "$1")
    verifica "$folosita"
    bash "$director_productie/rotire.sh" "$director_date/backups" "$folosita"
    printf '%s\n' 'Rotirea copiilor expirate s-a încheiat.'
    ;;
  *)
    eroare 'Operație necunoscută pentru backup.'
    ;;
esac
