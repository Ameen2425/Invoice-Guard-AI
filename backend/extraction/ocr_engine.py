"""RapidOCR wrapper for scanned PDFs and image invoices with per-line confidence."""
import threading
from typing import List
import cv2
import numpy as np

_ocr_lock = threading.Lock()
_ocr_instance = None


def _get_ocr():
    global _ocr_instance
    if _ocr_instance is None:
        with _ocr_lock:
            if _ocr_instance is None:
                from rapidocr_onnxruntime import RapidOCR
                _ocr_instance = RapidOCR()
    return _ocr_instance


def run_ocr_on_image(image_bgr: np.ndarray, page_number: int = 1) -> List[dict]:
    """
    Execute RapidOCR on a BGR image and return lines sorted top-to-bottom, left-to-right.
    Each line: {page, text, confidence, bbox: [x0, y0, x1, y1]} normalized 0..1.
    """
    if image_bgr is None or image_bgr.size == 0:
        return []

    h, w = image_bgr.shape[:2]
    # Upscale small images slightly for OCR readability without faking blur sharpness
    ocr_input = image_bgr
    if max(h, w) < 1000:
        scale = 1200.0 / max(h, w)
        ocr_input = cv2.resize(
            image_bgr,
            (int(w * scale), int(h * scale)),
            interpolation=cv2.INTER_CUBIC,
        )

    oh, ow = ocr_input.shape[:2]
    engine = _get_ocr()
    result, _ = engine(ocr_input)
    if not result:
        return []

    lines = []
    for item in result:
        if not item or len(item) < 3:
            continue
        poly, text, conf = item[0], str(item[1]).strip(), float(item[2])
        if not text:
            continue
        xs = [pt[0] for pt in poly]
        ys = [pt[1] for pt in poly]
        lines.append({
            'page': page_number,
            'text': text,
            'confidence': round(max(0.0, min(1.0, conf)), 4),
            'bbox': [
                round(max(0.0, min(1.0, min(xs) / max(ow, 1))), 4),
                round(max(0.0, min(1.0, min(ys) / max(oh, 1))), 4),
                round(max(0.0, min(1.0, max(xs) / max(ow, 1))), 4),
                round(max(0.0, min(1.0, max(ys) / max(oh, 1))), 4),
            ],
        })

    # Sort visually by top y coordinate bucket then left x coordinate
    lines.sort(key=lambda ln: (round(ln['bbox'][1], 2), ln['bbox'][0]))
    return lines
