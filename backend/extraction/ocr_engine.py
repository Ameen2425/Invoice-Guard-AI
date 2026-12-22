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


def preprocess_for_ocr(image_bgr: np.ndarray) -> np.ndarray:
    """
    Apply non-destructive OCR preprocessing:
    1) Upscale small images for character clarity
    2) Gentle bilateral denoising preserving text edges
    3) CLAHE luminance contrast enhancement for low-contrast scans
    4) Conservative deskewing when dominant text angle is between 0.5 and 12 degrees.
    """
    h, w = image_bgr.shape[:2]
    img = image_bgr
    if max(h, w) < 1200:
        scale = 1400.0 / max(h, w)
        img = cv2.resize(img, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_CUBIC)

    # Mild edge-preserving denoise + CLAHE on L-channel
    denoised = cv2.bilateralFilter(img, d=5, sigmaColor=40, sigmaSpace=40)
    lab = cv2.cvtColor(denoised, cv2.COLOR_BGR2LAB)
    l_ch, a_ch, b_ch = cv2.split(lab)
    clahe = cv2.createCLAHE(clipLimit=1.8, tileGridSize=(8, 8))
    l_eq = clahe.apply(l_ch)
    enhanced = cv2.cvtColor(cv2.merge((l_eq, a_ch, b_ch)), cv2.COLOR_LAB2BGR)

    # Conservative deskew via minAreaRect on dark foreground pixels
    gray = cv2.cvtColor(enhanced, cv2.COLOR_BGR2GRAY)
    thresh = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)[1]
    coords = np.column_stack(np.where(thresh > 0))
    if len(coords) > 250:
        angle = cv2.minAreaRect(coords)[-1]
        if angle < -45:
            angle = -(90 + angle)
        else:
            angle = -angle
        if 0.5 <= abs(angle) <= 12.0:
            eh, ew = enhanced.shape[:2]
            mat = cv2.getRotationMatrix2D((ew / 2.0, eh / 2.0), angle, 1.0)
            enhanced = cv2.warpAffine(
                enhanced,
                mat,
                (ew, eh),
                flags=cv2.INTER_CUBIC,
                borderMode=cv2.BORDER_REPLICATE,
            )
    return enhanced


def run_ocr_on_image(image_bgr: np.ndarray, page_number: int = 1) -> List[dict]:
    """
    Execute RapidOCR on a preprocessed BGR image and return lines sorted top-to-bottom, left-to-right.
    Each line: {page, text, confidence, bbox: [x0, y0, x1, y1]} normalized 0..1.
    """
    if image_bgr is None or image_bgr.size == 0:
        return []

    ocr_input = preprocess_for_ocr(image_bgr)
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
