import hashlib
import importlib
import io
import threading
import time
from functools import lru_cache

import cv2
import numpy as np
import torch
from PIL import Image
from src.master512 import resize_with_padding

from src.data import CONFIG, DIR, TASKS

pipeline = "artifacts.09_robustness.pipeline.retina_"
cam = importlib.import_module(pipeline + "gradcam")
raw = importlib.import_module(pipeline + "preprocessing").preprocess_rgb
transform = importlib.import_module(pipeline + "transforms").build_transforms()
LOCK = threading.RLock()  # Les hooks Grad-CAM sont partagés entre les sessions.
HASHES = {
    "binary": "d6c493cde38a03d2cbeef3bf8c76b1f67ec2b8ca7766777a14995b40394a6cf0",
    "multiclass": "62a51d269d065fa8c0093bf25c6198e775e20ff0c366aa110841aac5d8832b76",
}


def decode(data, extension=None):
    if not 0 < len(data) <= 15 * 1024**2:
        raise ValueError("Fichier vide ou supérieur à 15 Mio.")
    try:
        with Image.open(io.BytesIO(data), formats=("PNG", "JPEG")) as im:
            if extension and im.format != {"png": "PNG", "jpg": "JPEG", "jpeg": "JPEG"}.get(extension.lower()):
                raise ValueError
            if im.format == "JPEG" and not data.endswith(b"\xff\xd9"):
                raise ValueError
            if im.format == "PNG" and not data.endswith(b"IEND\xaeB\x60\x82"):
                raise ValueError
            if (min(im.size) < 32 or max(im.size) > 8192 or
                    im.width * im.height > 24_000_000 or getattr(im, "is_animated", False)):
                raise ValueError
            im.verify()
        with Image.open(io.BytesIO(data), formats=("PNG", "JPEG")) as im:
            im.load()  # Keep the independent Pillow validity check.
            dimensions = sorted(im.size)
        bgr = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
        if bgr is None or sorted(bgr.shape[:2]) != dimensions:
            raise ValueError
        rgb = Image.fromarray(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))
        if all(a == b for a, b in rgb.getextrema()):
            raise ValueError
        return rgb
    except Exception as exc:
        raise ValueError("Image illisible, uniforme ou hors limites. Utilisez un PNG ou JPEG fixe de 32 à 8 192 px par côté, 24 Mpx maximum.") from exc


def make_master(rgb):
    # Match the original BGR operation order, including the channel swap.
    bgr = cv2.cvtColor(np.asarray(rgb), cv2.COLOR_RGB2BGR)
    return Image.fromarray(cv2.cvtColor(resize_with_padding(bgr), cv2.COLOR_BGR2RGB))


def prepare(rgb, archived=False):
    """Only trusted callers may bypass master generation for 512 or 224 archives."""
    if archived and rgb.size not in ((224, 224), (512, 512)):
        raise ValueError("Unexpected archive dimensions")
    master = rgb if archived else make_master(rgb)
    x = Image.fromarray(raw(np.asarray(master)))
    if archived and rgb.size == (224, 224):
        # 09 evaluation transform starts with Resize, then ToTensor and Normalize.
        for op in transform.transforms[1:]:
            x = op(x)
    else:
        x = transform(x)
    preview = cam.tensor_to_rgb(x, CONFIG["binary"]["normalization"])
    return preview, x


@lru_cache(maxsize=2)
def model(task):
    path = DIR[7] / f"models/resnet50_{task}_best.pt"
    with path.open("rb") as stream:
        digest = hashlib.file_digest(stream, "sha256").hexdigest()
        if digest != HASHES[task] or digest != CONFIG[task]["checkpoint_sha256"]:
            raise ValueError("Empreinte du modèle incorrecte.")
        stream.seek(0)
        return cam.load_resnet50(stream, CONFIG[task]["num_classes"])


def predict(x):
    with LOCK, torch.inference_mode(False), torch.no_grad():
        nets = [model(t) for t in TASKS]
        start = time.perf_counter()
        scores = [net(x[None]).softmax(1)[0].numpy() for net in nets]
        elapsed = time.perf_counter() - start
    if not all(np.isfinite(s).all() for s in scores):
        raise ValueError("Scores non finis.")
    return scores, [int(scores[0][1] >= .5), int(scores[1].argmax())], elapsed


def explain(task, x, target):
    with LOCK:
        net = model(task)
        return cam.GradCAM(net, net.layer4[-1])(x, target_class=target)
