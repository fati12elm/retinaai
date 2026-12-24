"""Stage only verified runtime resources for a read-only local Docker mount."""
from hashlib import sha256
from pathlib import Path

from src.engine import HASHES
from src.data import DIR, ROOT


def stage():
    files = [(digest, ROOT / name) for digest, name in
             (line.split(maxsplit=1) for line in (ROOT / "src/runtime.sha256").read_text().splitlines())]
    files.extend((digest, DIR[7] / f"models/resnet50_{task}_best.pt") for task, digest in HASHES.items())
    target = ROOT / ".runtime"
    target.mkdir(mode=0o700, exist_ok=True)
    if target.is_symlink():
        raise ValueError("Invalid runtime folder")
    allowed = set()
    for expected, path in files:
        name = path.relative_to(ROOT / "artifacts")
        if name.parts[0] not in {DIR[i].name for i in range(5, 10)} or ".." in name.parts:
            raise ValueError(name)
        dest = target / name
        if dest.resolve() != dest:
            raise ValueError(name)
        allowed.add(dest)
        data = (dest if dest.exists() else path).read_bytes()
        if sha256(data).hexdigest() != expected:
            raise ValueError(name)
        if not dest.exists():
            dest.parent.mkdir(parents=True, exist_ok=True)
            with dest.open("xb") as out:
                out.write(data)
    if any(p.is_symlink() or (not p.is_dir() and p not in allowed) for p in target.rglob("*")):
        raise ValueError("Unexpected runtime content")
    print(len(allowed), "verified runtime files")


if __name__ == "__main__":
    stage()
