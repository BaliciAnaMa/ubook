#!/usr/bin/env bash
set -euo pipefail
umask 077

if [[ $# -lt 1 || $# -gt 2 || $1 != confirma-schema-compatibila || ${2:-anterioara} != anterioara && ${2:-anterioara} != activa ]]; then
  printf '%s\n' 'Verifică mai întâi compatibilitatea schemei. Folosește revenire.sh confirma-schema-compatibila [anterioara|activa].' >&2
  exit 64
fi
source "$(dirname -- "${BASH_SOURCE[0]}")/operatiuni.sh"
verifica_datele
exec 9>/run/lock/ubook-lansare.lock
flock -n 9 || eroare 'O altă operațiune de lansare este în curs.'
tinta=$versiune_anterioara
if [[ ${2:-anterioara} == activa ]]; then tinta=$versiune_activa; fi
for manifest in "$versiune_activa" "$tinta"; do
  [[ -f "$manifest" && ! -L "$manifest" ]] || eroare 'Lipsește unul dintre manifestele verificate.'
done
gazda=$(citeste_config APP_HOST)
[[ "$gazda" =~ ^[a-z0-9]+([.-][a-z0-9]+)+$ ]] || eroare 'APP_HOST trebuie să fie un nume DNS fără schemă sau port.'

verifica_public() {
  curl --fail --silent --show-error --retry 8 --retry-delay 4 --retry-all-errors --max-time 10 "https://$gazda/api/health" |
    grep -Eq '"status"[[:space:]]*:[[:space:]]*"ok"'
}

compose_pentru "$tinta" pull api caddy
if ! compose_pentru "$tinta" up --no-deps -d --wait --wait-timeout 120 api caddy || ! verifica_public; then
  compose_pentru "$versiune_activa" up --no-deps -d --wait --wait-timeout 120 api caddy
  eroare 'Versiunea anterioară nu a trecut verificarea. Versiunea activă a fost repornită.'
fi
if [[ "$tinta" == "$versiune_activa" ]]; then
  printf "%s\n" "Versiunea activă verificată a fost repornită."
  exit 0
fi
pastrata=$(mktemp "$director_productie/.activa.XXXXXX")
install -m 0600 "$versiune_activa" "$pastrata"
mv -- "$versiune_anterioara" "$versiune_activa"
mv -- "$pastrata" "$versiune_anterioara"
printf '%s\n' 'Imaginile anterioare au fost repornite după verificarea HTTPS și MySQL.'
