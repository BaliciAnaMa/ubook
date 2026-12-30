#!/usr/bin/env python3
"""Formatul backupului UBook cu MySQL și fișierele asociate."""

import gzip
import os
import re
import shutil
import stat
import sys
import tarfile
from contextlib import contextmanager
from pathlib import Path

MAX_MANIFEST = 8 * 1024 * 1024
MAX_IMAGINI = 1024 * 1024 * 1024
CHEIE_IMAGINE = re.compile(r"[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.webp")


def referinte(raw):
    if len(raw) > MAX_MANIFEST:
        raise ValueError("Indexul imaginilor este prea mare.")
    rezultat = {}
    for row in raw.decode("ascii").splitlines():
        key, size = row.split("\t")
        if not CHEIE_IMAGINE.fullmatch(key) or key in rezultat or not re.fullmatch(r"[1-9][0-9]{0,9}", size):
            raise ValueError("Indexul imaginilor conține o referință nevalidă.")
        rezultat[key] = int(size)
    if sum(rezultat.values()) > MAX_IMAGINI:
        raise ValueError("Volumul imaginilor depășește limita UBook.")
    return rezultat


@contextmanager
def fisier_local(path):
    # Deschidem fișiere regulate și refuzăm legăturile simbolice.
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(fd, "rb") as stream:
        info = os.fstat(stream.fileno())
        if not stat.S_ISREG(info.st_mode):
            raise ValueError("Copia acceptă numai fișiere regulate.")
        yield stream, info.st_size


def adauga(archive, path, name, expected=None):
    with fisier_local(path) as (stream, size):
        if expected is not None and size != expected:
            raise ValueError("Un fișier de imagine diferă de referința din MySQL.")
        member = tarfile.TarInfo(name)
        member.size = size
        member.mode = 0o600
        archive.addfile(member, stream)


def creeaza(index, database, images):
    with fisier_local(index) as (stream, _):
        entries = referinte(stream.read(MAX_MANIFEST + 1))
    with tarfile.open(fileobj=sys.stdout.buffer, mode="w|", format=tarfile.USTAR_FORMAT) as archive:
        adauga(archive, index, "referinte.tsv")
        adauga(archive, database, "baza.sql.gz")
        for key, size in entries.items():
            adauga(archive, images / key, "imagini/" + key, size)


def member(archive, name, size=None):
    item = archive.next()
    if not item or not item.isreg() or item.name != name or (size is not None and item.size != size):
        raise ValueError("Structura copiei sau dimensiunea unui fișier este nevalidă.")
    return item


def proceseaza(target=None):
    with tarfile.open(fileobj=sys.stdin.buffer, mode="r|") as archive:
        index = member(archive, "referinte.tsv")
        if index.size > MAX_MANIFEST:
            raise ValueError("Indexul imaginilor este prea mare.")
        raw = archive.extractfile(index).read()
        entries = referinte(raw)
        database = member(archive, "baza.sql.gz")
        if target:
            necesar = sum(entries.values()) + database.size + MAX_IMAGINI + MAX_MANIFEST
            if shutil.disk_usage(target).free < necesar:
                raise ValueError("Spațiu insuficient pentru restaurare și rezervă.")
            (target / "imagini").mkdir(mode=0o700)
            (target / "referinte.tsv").write_bytes(raw)
            with (target / "baza.sql.gz").open("xb") as stream:
                shutil.copyfileobj(archive.extractfile(database), stream)
        else:
            with gzip.GzipFile(fileobj=archive.extractfile(database)) as stream:
                while stream.read(1024 * 1024):
                    pass
        for key, size in entries.items():
            item = member(archive, "imagini/" + key, size)
            with archive.extractfile(item) as source:
                if target:
                    with (target / "imagini" / key).open("xb") as stream:
                        shutil.copyfileobj(source, stream)
                else:
                    while source.read(1024 * 1024):
                        pass
        if archive.next() is not None:
            raise ValueError("Copia conține fișiere neașteptate.")
    # Consumăm și completarea arhivei, ca GPG să poată valida întregul flux.
    while sys.stdin.buffer.read(1024 * 1024):
        pass


def main(args):
    os.umask(0o077)
    if len(args) == 4 and args[0] == "creeaza":
        creeaza(*(Path(value) for value in args[1:]))
    elif args == ["verifica"]:
        proceseaza()
    elif len(args) == 2 and args[0] == "extrage":
        proceseaza(Path(args[1]))
    else:
        raise ValueError("Operația arhivei pereche este nevalidă.")


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
    except (ValueError, OSError, EOFError, tarfile.TarError):
        sys.exit("Copia pereche nu a putut fi procesată în siguranță.")
