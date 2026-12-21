"""Clearly labelled demo mode extraction provider (only used if EXTRACTION_MODE=demo)."""
import os
import time
from . import ExtractionResult
from .base import BaseExtractionProvider


class DemoExtractionProvider(BaseExtractionProvider):
    provider_name = 'Demo Fixture Extractor (Sample Mode — Not Real AI)'
    extraction_mode = 'demo'

    def extract(self, file_path: str, mime_type: str, blur_threshold: float = 35.0) -> ExtractionResult:
        started = time.perf_counter()
        filename = os.path.basename(file_path)
        fields = {
            'vendor_name': 'Civic Infrastructure Partners Ltd.',
            'vendor_address': '420 Municipal Way, Suite 300',
            'vendor_email': 'billing@civicinfra.example',
            'vendor_tax_id': 'TAX-8842190',
            'invoice_number': f'DEMO-{abs(hash(filename)) % 9000 + 1000}',
            'invoice_date': '2026-12-10',
            'due_date': '2027-01-09',
            'po_number': 'PO-CITY-2026-412',
            'currency': 'USD',
            'subtotal': 2400.00,
            'tax_amount': 192.00,
            'discount_amount': 0.00,
            'shipping_charges': 0.00,
            'grand_total': 2592.00,
        }
        confs = {k: 0.90 for k in fields}
        evidence = {
            k: {'page': 1, 'text': f'[DEMO SAMPLE] {k}: {v}', 'confidence': 0.90}
            for k, v in fields.items()
        }
        line_items = [
            {
                'line_number': 1,
                'description': 'Stormwater Drain Inspection & Maintenance',
                'quantity': 12.0,
                'unit_price': 200.0,
                'tax_amount': 192.0,
                'line_total': 2400.0,
                'confidence_score': 0.90,
                'source_evidence': '[DEMO SAMPLE] Stormwater Drain Inspection & Maintenance',
            }
        ]
        return ExtractionResult(
            provider_name=self.provider_name,
            extraction_mode=self.extraction_mode,
            fields=fields,
            line_items=line_items,
            field_confidences=confs,
            source_evidence=evidence,
            average_confidence=0.90,
            image_quality_score=95.0,
            is_blurry=False,
            raw_text=f'[DEMO SAMPLE EXTRACTION FOR {filename}]',
            ocr_lines=[],
            page_count=1,
            processing_time_ms=int((time.perf_counter() - started) * 1000),
        )
