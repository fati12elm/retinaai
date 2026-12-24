import hashlib
from pathlib import Path

import cv2
import numpy as np
import pytest
from PIL import Image

from src import engine
from src.master512 import resize_with_padding


@pytest.mark.parametrize("h,w,top,left", [(1024,512,0,128), (80,160,128,0), (32,32,0,0),
                                        (512,512,0,0), (512,255,0,128)])
def test_geometry(h, w, top, left):
    src = np.full((h, w, 3), [10, 80, 190], dtype=np.uint8)
    expected = np.zeros((512, 512, 3), np.uint8)
    scale = 512 / max(h, w)
    expected[top:top+round(h*scale), left:left+round(w*scale)] = src[0, 0]
    np.testing.assert_array_equal(resize_with_padding(src), expected)


def test_provenance():
    path = Path(__file__).parents[1] / "src/master512.py"
    assert hashlib.sha256(path.read_bytes()).hexdigest() == "64c51675fb03342046fa01133d9732fe39d77a849c564d428a19c167e2bf5242"


@pytest.mark.parametrize("fmt,ext", [("PNG","png"), ("JPEG","jpg"), ("JPEG","jpeg")])
def test_rgb(tmp_path, fmt, ext):
    a = np.zeros((80, 64, 3), np.uint8)
    a[:40] = [230, 30, 0]
    dest = tmp_path / ("case." + ext)
    Image.fromarray(a).save(dest, fmt)
    ref = cv2.imread(str(dest))
    rgb = engine.decode(dest.read_bytes(), ext)
    np.testing.assert_array_equal(rgb, ref[:, :, ::-1])
    np.testing.assert_array_equal(engine.make_master(rgb), resize_with_padding(ref)[:, :, ::-1])


def test_archived(monkeypatch):
    def forbidden(*args):
        pytest.fail("unexpected resize")
    monkeypatch.setattr(engine, "make_master", forbidden)
    engine.prepare(Image.new("RGB", (512,512)), True)
    monkeypatch.setattr(engine.transform.transforms[0], "forward", forbidden)
    engine.prepare(Image.new("RGB", (224,224)), True)
    with pytest.raises(ValueError):
        engine.prepare(Image.new("RGB", (230,224)), True)


def test_corrupt(tmp_path):
    from src.verify_originals import checked_bytes
    path = tmp_path / "test.png"
    path.write_bytes(b"bad")
    with pytest.raises(ValueError, match="SHA256"):
        checked_bytes(path, "0"*64)


def test_private_imports():
    from src.verify_originals import ORIGINALS, verify
    if not ORIGINALS.exists():
        pytest.skip("private validation bundle absent")
    rows = verify()
    assert len(rows) == 16
    for r in rows:
        assert r["api"] and r["decode_equal"]
        for task in engine.TASKS:
            t = r[task]
            assert t["label"] == t["master"] and not t["flat"]
            if r["maximum"] == 0:
                assert r["preview_equal"] and r["tensor_max"] == 0
            if r["tensor_max"] == 0:
                assert t["score_max"] == t["heat_max"] == 0
