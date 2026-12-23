"""Acceptă numai rezultatul CI pentru versiunea curentă din main."""
import json
import re
import sys
from pathlib import Path

REPOZITORIU = "BaliciAnaMa/ubook"


def verifica(eveniment, versiune_curenta):
    try:
        rulare = eveniment["workflow_run"]
        sha = rulare["head_sha"]
        valid = (
            eveniment["action"] == "completed"
            and eveniment["repository"]["full_name"] == REPOZITORIU
            and rulare["head_repository"]["full_name"] == REPOZITORIU
            and rulare["name"] == "Verificări UBook"
            and rulare["path"] == ".github/workflows/ci.yml"
            and rulare["conclusion"] == "success"
            and rulare["event"] == "push"
            and rulare["head_branch"] == "main"
            and re.fullmatch(r"[a-f0-9]{40}", sha)
            and sha == versiune_curenta
        )
    except (KeyError, TypeError):
        valid = False
    if not valid:
        raise ValueError("Execuția CI nu corespunde versiunii curente din main.")
    return sha


if __name__ == "__main__":
    try:
        print(verifica(json.loads(Path(sys.argv[1]).read_text()), sys.argv[2]))
    except (ValueError, OSError, IndexError) as eroare:
        print(f"Publicarea a fost oprită. {eroare}", file=sys.stderr)
        sys.exit(1)
