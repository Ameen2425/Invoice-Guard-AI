"""Offline local OCR + PDF text extraction provider (PyMuPDF + RapidOCR)."""
import time
from typing import List

from ..ocr_engine import run_ocr_on_image
from ..parser import parse_invoice_structure
from ..preprocessor import get_pdf_page_count, prepare_document_pages
from . import ExtractionResult
from .base import BaseExtractionProvider


class LocalOCRExtractionProvider(BaseExtractionProvider):
    provider_name = 'PyMuPDF + RapidOCR Spatial Parser'
    extraction_mode = 'local_ocr'

    def extract(self, file_path: str, mime_type: str, blur_threshold: float = 35.0) -> ExtractionResult:
        started = time.perf_counter()
        total_pages = get_pdf_page_count(file_path, mime_type)
        pages = prepare_document_pages(file_path, mime_type)

        all_lines: List[dict] = []
        sharpness_scores: List[float] = []

        for page in pages:
            sharpness_scores.append(page.sharpness_score)
            # Use native PDF text layer when meaningful; otherwise run RapidOCR on rendered page
            if len(page.digital_lines) >= 5:
                all_lines.extend(page.digital_lines)
            else:
                ocr_lines = run_ocr_on_image(page.image_bgr, page_number=page.page_number)
                all_lines.extend(ocr_lines)

        avg_sharpness = round(sum(sharpness_scores) / len(sharpness_scores), 2) if sharpness_scores else 0.0
        is_blurry = avg_sharpness < blur_threshold

        parsed = parse_invoice_structure(all_lines, image_quality_score=avg_sharpness)
        elapsed_ms = int((time.perf_counter() - started) * 1000)

        return ExtractionResult(
            provider_name=self.provider_name,
            extraction_mode=self.extraction_mode,
            fields=parsed['fields'],
            line_items=parsed['line_items'],
            field_confidences=parsed['field_confidences'],
            source_evidence=parsed['source_evidence'],
            average_confidence=parsed['average_confidence'],
            image_quality_score=avg_sharpness,
            is_blurry=is_blurry,
            raw_text=parsed['raw_text'],
            ocr_lines=parsed['ocr_lines'],
            page_count=total_pages,
            processing_time_ms=elapsed_ms,
        )
