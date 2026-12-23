#!/usr/bin/env bash
set -euo pipefail
umask 077

if [[ $# -ne 2 || ! $1 =~ ^sha256:[0-9a-f]{64}$ || ! $2 =~ ^sha256:[0-9a-f]{64}$ ]]; then
  printf '%s\n' 'Folosește doi identificatori digest SHA-256, în ordinea API și web.' >&2
  exit 64
fi
api_digest=$1
web_digest=$2

source "$(dirname -- "${BASH_SOURCE[0]}")/operatiuni.sh"
verifica_datele
exec 9>/run/lock/ubook-lansare.lock
flock -n 9 || eroare 'O altă lansare UBook este în curs.'

gazda=$(citeste_config APP_HOST)
[[ "$gazda" =~ ^[a-z0-9]+([.-][a-z0-9]+)+$ ]] || eroare 'APP_HOST trebuie să fie un nume DNS fără schemă sau port.'
ip=$(citeste_config UBOOK_PUBLIC_IP)
[[ "$ip" =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]] || eroare 'Configurează Elastic IP-ul existent.'
mysql_image=$(citeste_config MYSQL_IMAGE)
[[ "$mysql_image" =~ ^(docker\.io/library/)?mysql(@sha256:|:8\.4\.[0-9]+@sha256:)[0-9a-f]{64}$ ]] ||
  eroare 'MYSQL_IMAGE trebuie fixată prin digest și verificată ca versiune MySQL 8.4.'
for cale in mysql caddy/data caddy/config backups; do
  [[ -d "$director_date/$cale" && ! -L "$director_date/$cale" ]] || eroare "Lipsește directorul persistent $cale."
done

candidat=$(mktemp "$director_productie/.candidat.XXXXXX")
trap 'unlink "$candidat" 2>/dev/null || true' EXIT
printf 'API_IMAGE=ghcr.io/balicianama/ubook-api@%s\nWEB_IMAGE=ghcr.io/balicianama/ubook-web@%s\n' "$api_digest" "$web_digest" > "$candidat"

compose_pentru "$candidat" config --quiet
compose_pentru "$candidat" pull mysql api caddy
compose_pentru "$candidat" run --rm --no-deps caddy caddy validate --config /etc/caddy/Caddyfile

fallback_static=$(citeste_config CADDY_STATIC_COMPOSE)
if [[ ! -f "$versiune_activa" ]]; then
  [[ -f "$fallback_static" && "$fallback_static" =~ ^/[a-zA-Z0-9_./-]+/compose\.yaml$ ]] ||
    eroare 'Pentru prima lansare indică fișierul Compose al paginii statice în CADDY_STATIC_COMPOSE.'
fi

compose_pentru "$candidat" up -d --wait --wait-timeout 130 mysql
UBOOK_MANIFEST="$candidat" "$director_productie/backup.sh" creeaza

# Păstrează digesturile încercate pentru diagnostic, inclusiv după erori de migrare.
install -m 0600 "$candidat" "$director_productie/incercare.env"
compose_pentru "$candidat" run --rm --no-deps migrare

verifica_public() {
  curl --fail --silent --show-error --retry 8 --retry-delay 4 --retry-all-errors --max-time 10 "https://$gazda/api/health" |
    grep -Eq '"status"[[:space:]]*:[[:space:]]*"ok"'
}

if [[ ! -f "$versiune_activa" ]]; then
  docker compose -f "$fallback_static" --env-file "$fisier_config" stop caddy
fi
if ! compose_pentru "$candidat" up -d --wait --wait-timeout 120 api caddy || ! verifica_public; then
  if [[ ! -f "$versiune_activa" ]]; then
    compose_pentru "$candidat" stop caddy api
    docker compose -f "$fallback_static" --env-file "$fisier_config" start caddy
    eroare 'Verificarea a eșuat. Pagina statică a fost repornită. Migrarea aplicată rămâne în baza de date.'
  fi
  eroare 'Lansarea nu a trecut verificarea. Verifică manual schema și containerele folosind incercare.env. După confirmarea compatibilității folosește revenire.sh confirma-schema-compatibila activa.'
fi

if [[ -f "$versiune_activa" ]] && ! cmp -s "$candidat" "$versiune_activa"; then
  install -m 0600 "$versiune_activa" "$versiune_anterioara"
fi
mv -f -- "$candidat" "$versiune_activa"
printf '%s\n' 'Lansarea UBook a trecut verificarea HTTPS și MySQL.'
