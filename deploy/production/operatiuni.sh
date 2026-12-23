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
