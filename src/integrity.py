"""Verify the runtime subset against trusted release hashes before import."""
from hashlib import file_digest
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]


def verify_runtime():
    for line in (BASE / "src/runtime.sha256").read_text().splitlines():
        expected, name = line.split(maxsplit=1)
        with (BASE / name).open("rb") as stream:
            if file_digest(stream, "sha256").hexdigest() != expected:
                raise ValueError("Invalid resource digest")
