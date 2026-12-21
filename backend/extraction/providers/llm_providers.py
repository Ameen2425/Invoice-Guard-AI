"""Optional LLM-backed structured invoice extraction providers (Gemini & OpenAI)."""
import json
import time
from typing import Dict

import cv2
from django.conf import settings

from ..ocr_engine import run_ocr_on_image
from ..parser import parse_date_string, parse_decimal
from ..preprocessor import get_pdf_page_count, prepare_document_pages
from . import ExtractionResult
from .base import BaseExtractionProvider
from .local_ocr import LocalOCRExtractionProvider

EXTRACTION_PROMPT = """You are an accounts payable document extraction engine for a city council.
Extract ONLY values visibly present in the supplied invoice document/text.
CRITICAL RULES:
- NEVER invent, guess, or calculate missing values. If a field is missing or unreadable, return null.
- Dates MUST be formatted YYYY-MM-DD (or null).
- Monetary amounts MUST be numbers (or null).
- Return valid JSON matching exactly this schema:
{
  "fields": {
    "vendor_name": string|null,
    "vendor_address": string|null,
    "vendor_email": string|null,
    "vendor_tax_id": string|null,
    "invoice_number": string|null,
    "invoice_date": string|null,
    "due_date": string|null,
    "po_number": string|null,
    "currency": string|null,
    "subtotal": number|null,
    "tax_amount": number|null,
    "discount_amount": number|null,
    "shipping_charges": number|null,
    "grand_total": number|null
  },
  "field_confidences": {
    "<field_name>": number_between_0_and_1
  },
  "source_evidence": {
    "<field_name>": {"text": string, "page": number}
  },
  "line_items": [
    {
      "description": string,
      "quantity": number|null,
      "unit_price": number|null,
      "tax_amount": number|null,
      "line_total": number|null,
      "confidence_score": number_between_0_and_1
    }
  ]
}
"""


def _normalize_llm_payload(payload: dict) -> dict:
    raw_fields = payload.get('fields') or {}
    clean_fields: Dict[str, object] = {
        'vendor_name': raw_fields.get('vendor_name') or None,
        'vendor_address': raw_fields.get('vendor_address') or None,
        'vendor_email': raw_fields.get('vendor_email') or None,
        'vendor_tax_id': raw_fields.get('vendor_tax_id') or None,
        'invoice_number': raw_fields.get('invoice_number') or None,
        'invoice_date': parse_date_string(raw_fields.get('invoice_date')) if raw_fields.get('invoice_date') else None,
        'due_date': parse_date_string(raw_fields.get('due_date')) if raw_fields.get('due_date') else None,
        'po_number': raw_fields.get('po_number') or None,
        'currency': (raw_fields.get('currency') or '').upper() or None,
        'subtotal': parse_decimal(str(raw_fields.get('subtotal'))) if raw_fields.get('subtotal') is not None else None,
        'tax_amount': parse_decimal(str(raw_fields.get('tax_amount'))) if raw_fields.get('tax_amount') is not None else None,
        'discount_amount': parse_decimal(str(raw_fields.get('discount_amount'))) if raw_fields.get('discount_amount') is not None else None,
        'shipping_charges': parse_decimal(str(raw_fields.get('shipping_charges'))) if raw_fields.get('shipping_charges') is not None else None,
        'grand_total': parse_decimal(str(raw_fields.get('grand_total'))) if raw_fields.get('grand_total') is not None else None,
    }
    confs = {
        k: round(max(0.0, min(1.0, float(v))), 4)
        for k, v in (payload.get('field_confidences') or {}).items()
        if clean_fields.get(k) is not None and isinstance(v, (int, float))
    }
    evidence = {
        k: v
        for k, v in (payload.get('source_evidence') or {}).items()
        if clean_fields.get(k) is not None and isinstance(v, dict)
    }
    items = []
    for idx, item in enumerate(payload.get('line_items') or [], start=1):
        desc = (item.get('description') or '').strip()
        if not desc:
            continue
        items.append({
            'line_number': idx,
            'description': desc,
            'quantity': parse_decimal(str(item.get('quantity'))) if item.get('quantity') is not None else None,
            'unit_price': parse_decimal(str(item.get('unit_price'))) if item.get('unit_price') is not None else None,
            'tax_amount': parse_decimal(str(item.get('tax_amount'))) if item.get('tax_amount') is not None else None,
            'line_total': parse_decimal(str(item.get('line_total'))) if item.get('line_total') is not None else None,
            'confidence_score': float(item.get('confidence_score') or 0.85),
            'source_evidence': desc,
        })
    return {
        'fields': clean_fields,
        'field_confidences': confs,
        'source_evidence': evidence,
        'line_items': items,
    }


class GeminiExtractionProvider(BaseExtractionProvider):
    provider_name = 'Google Gemini Vision + OCR'
    extraction_mode = 'gemini'

    def extract(self, file_path: str, mime_type: str, blur_threshold: float = 35.0) -> ExtractionResult:
        started = time.perf_counter()
        if not settings.GEMINI_API_KEY:
            return LocalOCRExtractionProvider().extract(file_path, mime_type, blur_threshold)

        total_pages = get_pdf_page_count(file_path, mime_type)
        pages = prepare_document_pages(file_path, mime_type)
        all_lines = []
        sharpness = []
        image_parts = []

        from google import genai
        from google.genai import types

        for page in pages[:4]:
            sharpness.append(page.sharpness_score)
            if len(page.digital_lines) >= 5:
                all_lines.extend(page.digital_lines)
            else:
                all_lines.extend(run_ocr_on_image(page.image_bgr, page.page_number))
            ok, buf = cv2.imencode('.png', page.image_bgr)
            if ok:
                image_parts.append(types.Part.from_bytes(data=buf.tobytes(), mime_type='image/png'))

        avg_sharp = round(sum(sharpness) / len(sharpness), 2) if sharpness else 0.0
        raw_text = '\n'.join(l['text'] for l in all_lines)

        try:
            client = genai.Client(api_key=settings.GEMINI_API_KEY)
            response = client.models.generate_content(
                model=settings.GEMINI_MODEL,
                contents=[
                    EXTRACTION_PROMPT + f'\n\nOCR/PDF Reference Text:\n{raw_text[:8000]}',
                    *image_parts,
                ],
                config=types.GenerateContentConfig(response_mime_type='application/json', temperature=0.0),
            )
            payload = json.loads(response.text)
            norm = _normalize_llm_payload(payload)
            elapsed_ms = int((time.perf_counter() - started) * 1000)
            avg_conf = round(
                sum(norm['field_confidences'].values()) / len(norm['field_confidences']), 4
            ) if norm['field_confidences'] else 0.0
            return ExtractionResult(
                provider_name=f'Gemini ({settings.GEMINI_MODEL})',
                extraction_mode=self.extraction_mode,
                fields=norm['fields'],
                line_items=norm['line_items'],
                field_confidences=norm['field_confidences'],
                source_evidence=norm['source_evidence'],
                average_confidence=avg_conf,
                image_quality_score=avg_sharp,
                is_blurry=avg_sharp < blur_threshold,
                raw_text=raw_text,
                ocr_lines=all_lines,
                page_count=total_pages,
                processing_time_ms=elapsed_ms,
            )
        except Exception as exc:
            # Fallback to local OCR while preserving transparency
            fallback = LocalOCRExtractionProvider().extract(file_path, mime_type, blur_threshold)
            fallback.error_message = f'Gemini fallback to Local OCR: {exc}'
            return fallback


class OpenAIExtractionProvider(BaseExtractionProvider):
    provider_name = 'OpenAI Structured Vision'
    extraction_mode = 'openai'

    def extract(self, file_path: str, mime_type: str, blur_threshold: float = 35.0) -> ExtractionResult:
        started = time.perf_counter()
        if not settings.OPENAI_API_KEY:
            return LocalOCRExtractionProvider().extract(file_path, mime_type, blur_threshold)

        import base64
        from openai import OpenAI

        total_pages = get_pdf_page_count(file_path, mime_type)
        pages = prepare_document_pages(file_path, mime_type)
        all_lines = []
        sharpness = []
        content_parts = []

        for page in pages[:3]:
            sharpness.append(page.sharpness_score)
            if len(page.digital_lines) >= 5:
                all_lines.extend(page.digital_lines)
            else:
                all_lines.extend(run_ocr_on_image(page.image_bgr, page.page_number))
            ok, buf = cv2.imencode('.png', page.image_bgr)
            if ok:
                b64 = base64.b64encode(buf.tobytes()).decode('ascii')
                content_parts.append({
                    'type': 'image_url',
                    'image_url': {'url': f'data:image/png;base64,{b64}'},
                })

        avg_sharp = round(sum(sharpness) / len(sharpness), 2) if sharpness else 0.0
        raw_text = '\n'.join(l['text'] for l in all_lines)
        content_parts.insert(
            0,
            {'type': 'text', 'text': EXTRACTION_PROMPT + f'\n\nOCR/PDF Reference Text:\n{raw_text[:8000]}'},
        )

        try:
            client = OpenAI(api_key=settings.OPENAI_API_KEY)
            resp = client.chat.completions.create(
                model=settings.OPENAI_MODEL,
                temperature=0,
                response_format={'type': 'json_object'},
                messages=[{'role': 'user', 'content': content_parts}],
            )
            payload = json.loads(resp.choices[0].message.content)
            norm = _normalize_llm_payload(payload)
            elapsed_ms = int((time.perf_counter() - started) * 1000)
            avg_conf = round(
                sum(norm['field_confidences'].values()) / len(norm['field_confidences']), 4
            ) if norm['field_confidences'] else 0.0
            return ExtractionResult(
                provider_name=f'OpenAI ({settings.OPENAI_MODEL})',
                extraction_mode=self.extraction_mode,
                fields=norm['fields'],
                line_items=norm['line_items'],
                field_confidences=norm['field_confidences'],
                source_evidence=norm['source_evidence'],
                average_confidence=avg_conf,
                image_quality_score=avg_sharp,
                is_blurry=avg_sharp < blur_threshold,
                raw_text=raw_text,
                ocr_lines=all_lines,
                page_count=total_pages,
                processing_time_ms=elapsed_ms,
            )
        except Exception as exc:
            fallback = LocalOCRExtractionProvider().extract(file_path, mime_type, blur_threshold)
            fallback.error_message = f'OpenAI fallback to Local OCR: {exc}'
            return fallback
