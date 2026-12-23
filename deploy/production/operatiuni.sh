#!/usr/bin/env bash

director_productie="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
fisier_config=/etc/ubook/productie.env
director_date=/srv/ubook-data
versiune_activa="$director_productie/activa.env"
versiune_anterioara="$director_productie/anterioara.env"

eroare() {
  printf '%s\n' "$*" >&2
  exit 1
}

citeste_config() {
  local nume=$1
  sed -n "s/^${nume}=//p" "$fisier_config"
}

verifica_datele() {
  mountpoint -q "$director_date" || eroare 'Volumul persistent UBook nu este montat.'
  [[ -f "$fisier_config" && ! -L "$fisier_config" ]] || eroare 'Lipsește configurația locală UBook.'
  [[ "$(stat -c '%u:%a' "$fisier_config")" == 0:600 ]] || eroare 'Configurația trebuie să fie a utilizatorului root și să aibă modul 0600.'
}

compose_pentru() {
  local manifest=$1
  shift
  docker compose -f "$director_productie/compose.yaml" --env-file "$fisier_config" --env-file "$manifest" "$@"
}

blocheaza_operatiuni() {
  local lock=/run/lock/ubook-lansare.lock
  # Un backup lansat de scriptul de deploy moștenește descriptorul deja blocat.
  if [[ "$(readlink "/proc/$$/fd/9" 2>/dev/null || true)" != "$lock" ]]; then
    exec 9>"$lock"
  fi
  flock -n 9 || eroare 'O altă operațiune UBook este în curs.'
}

valideaza_capacitatea() {
  [[ "$1" =~ ^[0-9]+$ && "$2" =~ ^[0-9]+$ && "$3" =~ ^[0-9]+$ ]] || eroare 'Capacitatea disponibilă nu a putut fi măsurată.'
  (( $1 >= 3145728 && $2 >= 1048576 && $3 >= 524288 )) ||
    eroare 'Spațiu sau memorie insuficientă. Verifică discul Docker, EBS și memoria disponibilă.'
}

verifica_capacitatea() {
  local director_docker spatiu_docker spatiu_date memorie
  director_docker=$(docker info --format '{{.DockerRootDir}}')
  spatiu_docker=$(df -Pk "$director_docker" | awk 'NR==2 {print $4}')
  spatiu_date=$(df -Pk "$director_date" | awk 'NR==2 {print $4}')
  memorie=$(awk '/^MemAvailable:/ {print $2}' /proc/meminfo)
  valideaza_capacitatea "$spatiu_docker" "$spatiu_date" "$memorie"
}
