#!/usr/bin/env bash
set -euo pipefail
umask 077

source "$(dirname -- "${BASH_SOURCE[0]}")/operatiuni.sh"
if [[ $(id -u) != 0 || $# != 1 || ! "$1" =~ ^(creeaza|recupereaza|retrogradeaza)$ ]]; then
  eroare 'Rulează interactiv ca root: admin-cont.sh creeaza | recupereaza | retrogradeaza.'
fi
verifica_datele
[[ -f "$versiune_activa" && ! -L "$versiune_activa" ]] ||
  eroare 'Lipsește manifestul verificat al versiunii active.'

python3 - "$1" "$director_productie/compose.yaml" "$fisier_config" "$versiune_activa" <<'PY'
import fcntl
import getpass
import json
import subprocess
import sys
import warnings

action, compose, config, manifest = sys.argv[1:]
warnings.simplefilter("error", getpass.GetPassWarning)
reasons = {
    "creeaza": "Configurarea dedicată aprobată de responsabila proiectului.",
    "recupereaza": "Recuperare administrativă autorizată prin accesul la server.",
    "retrogradeaza": "Trecerea contului din pilot la Student după confirmarea contului dedicat.",
}

try:
    account = getpass.getpass("Adresă de e-mail: ").strip()
    payload = {"email": account, "reason": reasons[action]}
    if action == "retrogradeaza":
        payload["replacement"] = getpass.getpass("Adresa administratorului dedicat: ").strip()
        with open("/dev/tty", encoding="utf-8") as terminal:
            print("Contul dedicat a fost verificat în browser? Scrie DA pentru a confirma: ", end="", flush=True)
            payload["confirmed"] = terminal.readline().strip() == "DA"
        if not payload["confirmed"]:
            sys.exit("Operațiune anulată.")
    else:
        password = getpass.getpass("Parolă nouă, minimum 15 caractere: ")
        if password != getpass.getpass("Repetă parola: "):
            sys.exit("Parolele diferă. Operațiune anulată.")
        payload["password"] = password

    with open("/run/lock/ubook-lansare.lock", "a", encoding="utf-8") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        result = subprocess.run(
            ["docker", "compose", "-f", compose, "--env-file", config, "--env-file", manifest,
             "exec", "-T", "-e", "UBOOK_ADMIN_ACTOR=operator-ec2", "api",
             "node", "dist/admin-cli.js", action],
            input=json.dumps(payload), text=True, check=False,
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
    if result.returncode:
        sys.exit("Operațiunea nu a reușit. Verifică eligibilitatea contului și disponibilitatea API-ului.")
    print("Operațiunea administrativă a fost înregistrată.")
except BlockingIOError:
    sys.exit("O operațiune UBook este în curs. Încearcă din nou după finalizarea ei.")
except (EOFError, getpass.GetPassWarning, OSError):
    sys.exit("Este necesar un terminal autorizat în care intrarea ascunsă funcționează.")
PY
