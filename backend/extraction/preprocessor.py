"""Document validation, PDF text/image rendering, and image quality analysis."""
import hashlib
import os
from dataclasses import dataclass
from typing import List, Tuple

import cv2
import numpy as np
import pymupdf as fitz
from django.conf import settings
from PIL import Image, ImageOps


class FileValidationError(ValueError):
    """Raised when an uploaded file fails extension, size, or magic-byte checks."""


@dataclass
class PreparedPage:
    page_number: int
    image_bgr: np.ndarray
    width: int
    height: int
    digital_lines: List[dict]
    sharpness_score: float


MAGIC_SIGNATURES = {
    '.pdf': (b'%PDF', 'application/pdf'),
    '.png': (b'\x89PNG\r\n\x1a\n', 'image/png'),
    '.jpg': (b'\xff\xd8\xff', 'image/jpeg'),
    '.jpeg': (b'\xff\xd8\xff', 'image/jpeg'),
}


def validate_uploaded_file(uploaded_file) -> Tuple[str, str, int]:
    """Validate extension, byte size, and magic header. Returns (mime_type, sha256, size)."""
    filename = getattr(uploaded_file, 'name', '') or ''
    ext = os.path.splitext(filename)[1].lower()
    if ext not in settings.ALLOWED_UPLOAD_EXTENSIONS:
        raise FileValidationError(
            f'Unsupported file type "{ext or "unknown"}". Allowed formats: PDF, JPG, PNG.'
        )

    size = getattr(uploaded_file, 'size', None)
    if size is None:
        uploaded_file.seek(0, os.SEEK_END)
        size = uploaded_file.tell()
        uploaded_file.seek(0)

    if size <= 0:
        raise FileValidationError('Uploaded file is empty.')

    if size > settings.MAX_UPLOAD_SIZE_BYTES:
        raise FileValidationError(
            f'File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB.'
        )

    uploaded_file.seek(0)
    header = uploaded_file.read(16)
    expected_prefix, mime_type = MAGIC_SIGNATURES[ext]
    if not header.startswith(expected_prefix):
        raise FileValidationError(
            f'File signature does not match {ext.upper()} format. Upload rejected for security.'
        )

    # Compute SHA-256 checksum
    uploaded_file.seek(0)
    hasher = hashlib.sha256()
    for chunk in iter(lambda: uploaded_file.read(65536), b''):
        hasher.update(chunk)
    uploaded_file.seek(0)
    return mime_type, hasher.hexdigest(), size


def compute_sharpness_score(image_bgr: np.ndarray) -> float:
    """
    Compute normalized text-edge sharpness score (0..100).
    Measures Laplacian edge energy specifically over foreground ink/text regions
    after mild 3x3 median denoising so blank margins and single-pixel grain
    do not distort scan focus assessment.
    Crisp scans score ~75-100; blurry scans drop below 35.
    """
    if image_bgr is None or image_bgr.size == 0:
        return 0.0
    gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY)
    h, w = gray.shape
    if w > 1200:
        scale = 1200.0 / w
        gray = cv2.resize(gray, (1200, max(1, int(h * scale))), interpolation=cv2.INTER_AREA)

    denoised = cv2.medianBlur(gray, 3)
    lap_abs = np.abs(cv2.Laplacian(denoised, cv2.CV_64F))

    # Isolate foreground text/lines relative to page background luminance
    bg_level = float(np.percentile(denoised, 85))
    ink_cutoff = max(60.0, bg_level - 35.0)
    fg_mask = (denoised < ink_cutoff).astype(np.uint8)
    if fg_mask.any():
        fg_dilated = cv2.dilate(fg_mask, np.ones((7, 7), np.uint8)) > 0
        fg_p95 = float(np.percentile(lap_abs[fg_dilated], 95))
    else:
        fg_p95 = float(np.percentile(lap_abs, 99))

    score = min(100.0, max(0.0, (fg_p95 / 120.0) * 100.0))
    return round(score, 2)


def _load_image_bgr(file_path: str) -> np.ndarray:
    with Image.open(file_path) as img:
        img = ImageOps.exif_transpose(img).convert('RGB')
        arr = np.array(img)
        return cv2.cvtColor(arr, cv2.COLOR_RGB2BGR)


def prepare_document_pages(file_path: str, mime_type: str, max_pages: int = 10) -> List[PreparedPage]:
    """Load PDF or image pages, extracting embedded PDF text lines and rendered images."""
    pages: List[PreparedPage] = []

    if mime_type == 'application/pdf' or file_path.lower().endswith('.pdf'):
        doc = fitz.open(file_path)
        try:
            total = min(len(doc), max_pages)
            for idx in range(total):
                page = doc[idx]
                rect = page.rect
                pw = max(rect.width, 1.0)
                ph = max(rect.height, 1.0)

                # Extract structured text spans/lines with normalized bboxes
                text_dict = page.get_text('dict')
                digital_lines = []
                for block in text_dict.get('blocks', []):
                    if block.get('type') != 0:
                        continue
                    for line in block.get('lines', []):
                        spans = line.get('spans', [])
                        line_text = ''.join(s.get('text', '') for s in spans).strip()
                        if not line_text:
                            continue
                        x0, y0, x1, y1 = line.get('bbox', (0, 0, 0, 0))
                        digital_lines.append({
                            'page': idx + 1,
                            'text': line_text,
                            'confidence': 0.99,
                            'bbox': [
                                round(x0 / pw, 4),
                                round(y0 / ph, 4),
                                round(x1 / pw, 4),
                                round(y1 / ph, 4),
                            ],
                        })

                pix = page.get_pixmap(matrix=fitz.Matrix(2.0, 2.0), alpha=False)
                img_arr = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n)
                img_bgr = cv2.cvtColor(img_arr, cv2.COLOR_RGB2BGR)
                sharpness = 98.0 if len(digital_lines) >= 5 else compute_sharpness_score(img_bgr)

                pages.append(
                    PreparedPage(
                        page_number=idx + 1,
                        image_bgr=img_bgr,
                        width=pix.width,
                        height=pix.height,
                        digital_lines=digital_lines,
                        sharpness_score=sharpness,
                    )
                )
        finally:
            doc.close()
    else:
        img_bgr = _load_image_bgr(file_path)
        h, w = img_bgr.shape[:2]
        sharpness = compute_sharpness_score(img_bgr)
        pages.append(
            PreparedPage(
                page_number=1,
                image_bgr=img_bgr,
                width=w,
                height=h,
                digital_lines=[],
                sharpness_score=sharpness,
            )
        )

    return pages


def get_pdf_page_count(file_path: str, mime_type: str) -> int:
    if mime_type == 'application/pdf' or file_path.lower().endswith('.pdf'):
        doc = fitz.open(file_path)
        try:
            return len(doc)
        finally:
            doc.close()
    return 1


def render_page_png_bytes(file_path: str, mime_type: str, page_number: int = 1, dpi: int = 150) -> bytes:
    """Render a specific page of an invoice PDF or image as PNG bytes for secure viewer."""
    if mime_type == 'application/pdf' or file_path.lower().endswith('.pdf'):
        doc = fitz.open(file_path)
        try:
            if page_number < 1 or page_number > len(doc):
                raise IndexError('Requested page number out of range.')
            page = doc[page_number - 1]
            scale = dpi / 72.0
            pix = page.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False)
            return pix.tobytes('png')
        finally:
            doc.close()
    else:
        if page_number != 1:
            raise IndexError('Image invoices only have 1 page.')
        with Image.open(file_path) as img:
            img = ImageOps.exif_transpose(img).convert('RGB')
            import io
            buf = io.BytesIO()
            img.save(buf, format='PNG')
            return buf.getvalue()
