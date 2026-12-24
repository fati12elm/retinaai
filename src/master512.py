"""Fonction originale extraite du notebook 02."""

import cv2
import numpy as np


def resize_with_padding(image, size=512):

    h, w = image.shape[:2]

    scale = min(size / w, size / h)

    new_w = max(1, round(w * scale))
    new_h = max(1, round(h * scale))

    interpolation = (
        cv2.INTER_AREA if scale < 1
        else cv2.INTER_CUBIC
    )

    resized = cv2.resize(
        image,
        (new_w, new_h),
        interpolation=interpolation
    )

    canvas = np.zeros(
        (size, size, 3),
        dtype=np.uint8
    )

    x = (size - new_w) // 2
    y = (size - new_h) // 2

    canvas[y:y + new_h, x:x + new_w] = resized

    return canvas
