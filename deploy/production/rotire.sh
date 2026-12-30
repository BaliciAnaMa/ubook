#!/usr/bin/env bash
set -euo pipefail

[[ $# -eq 2 && -d "$1" && ! -L "$1" && -f "$2" && ! -L "$2" ]] || exit 64
director=$(realpath -- "$1")
verificata=$(realpath -- "$2")
[[ "$(dirname -- "$verificata")" == "$director" && -f "$verificata.sha256" && ! -L "$verificata.sha256" ]] || exit 64
[[ "$(basename -- "$verificata")" =~ ^ubook-[0-9]{8}T[0-9]{6}Z-[a-zA-Z0-9]+\.(sql\.gz|tar)\.gpg$ ]] || exit 64

# Se elimină numai perechi de copii UBook mai vechi de șapte zile.
while IFS= read -r -d '' copie; do
  [[ "$copie" != "$verificata" && "$(basename -- "$copie")" =~ ^ubook-[0-9]{8}T[0-9]{6}Z-[a-zA-Z0-9]+\.(sql\.gz|tar)\.gpg$ ]] || continue
  [[ -f "$copie.sha256" && ! -L "$copie.sha256" ]] || continue
  unlink "$copie"
  unlink "$copie.sha256"
done < <(find "$director" -maxdepth 1 -type f \( -name 'ubook-*.sql.gz.gpg' -o -name 'ubook-*.tar.gpg' \) -mmin +10080 -print0)
