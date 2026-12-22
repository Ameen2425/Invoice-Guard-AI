"""Modular invoice processing pipeline orchestrating extraction, vendor linking, and validation."""
from datetime import date
from decimal import Decimal, InvalidOperation
from typing import Optional

from django.db import transaction

from extraction.models import InvoiceExtraction
from extraction.parser import parse_date_string
from extraction.providers.factory import get_extraction_provider
from validation.engine import run_invoice_validation
from validation.models import ValidationConfig
from vendors.services import resolve_or_create_vendor
from .models import Invoice, InvoiceLineItem, ReviewHistory


def _to_decimal(val) -> Optional[Decimal]:
    if val is None or val == '':
        return None
    try:
        return Decimal(str(val)).quantize(Decimal('0.01'))
    except (InvalidOperation, ValueError):
        return None


def _to_qty_decimal(val) -> Optional[Decimal]:
    if val is None or val == '':
        return None
    try:
        return Decimal(str(val)).quantize(Decimal('0.001'))
    except (InvalidOperation, ValueError):
        return None


def _to_date(val) -> Optional[date]:
    if not val:
        return None
    if isinstance(val, date):
        return val
    parsed = parse_date_string(str(val))
    if not parsed:
        return None
    try:
        return date.fromisoformat(parsed)
    except ValueError:
        return None


def run_extraction_stage(invoice: Invoice, actor=None) -> Invoice:
    """Execute document reading and AI/OCR extraction, saving structured JSON and line items."""
    config = ValidationConfig.get_active()
    invoice.processing_stage = Invoice.STATUS_READING
    invoice.status = Invoice.STATUS_READING
    invoice.save(update_fields=['processing_stage', 'status', 'updated_at'])

    provider = get_extraction_provider()
    invoice.processing_stage = Invoice.STATUS_EXTRACTING
    invoice.status = Invoice.STATUS_EXTRACTING
    invoice.save(update_fields=['processing_stage', 'status', 'updated_at'])

    try:
        result = provider.extract(
            invoice.file.path,
            invoice.file_mime_type,
            blur_threshold=config.blur_threshold,
        )
    except Exception as exc:
        invoice.processing_stage = Invoice.STATUS_EXTRACTION_FAILED
        invoice.status = Invoice.STATUS_EXTRACTION_FAILED
        invoice.save(update_fields=['processing_stage', 'status', 'updated_at'])
        InvoiceExtraction.objects.update_or_create(
            invoice=invoice,
            defaults={
                'provider_name': provider.provider_name,
                'extraction_mode': provider.extraction_mode,
                'error_message': str(exc),
            },
        )
        raise

    fields = result.fields or {}
    with transaction.atomic():
        InvoiceExtraction.objects.update_or_create(
            invoice=invoice,
            defaults={
                'provider_name': result.provider_name,
                'extraction_mode': result.extraction_mode,
                'raw_text': result.raw_text,
                'ocr_lines': result.ocr_lines,
                'structured_payload': {
                    'fields': fields,
                    'line_items': result.line_items,
                },
                'field_confidences': result.field_confidences,
                'source_evidence': result.source_evidence,
                'average_confidence': result.average_confidence,
                'image_quality_score': result.image_quality_score,
                'is_blurry': result.is_blurry,
                'processing_time_ms': result.processing_time_ms,
                'error_message': result.error_message,
            },
        )

        # Resolve or create Vendor only from extracted identity (never invent)
        vendor = resolve_or_create_vendor(
            name=fields.get('vendor_name'),
            tax_id=fields.get('vendor_tax_id'),
            email=fields.get('vendor_email'),
            address=fields.get('vendor_address'),
        )

        invoice.vendor = vendor
        invoice.page_count = result.page_count or 1
        invoice.vendor_name_extracted = (fields.get('vendor_name') or '')[:255]
        invoice.vendor_address_extracted = fields.get('vendor_address') or ''
        invoice.vendor_email_extracted = (fields.get('vendor_email') or '')[:254]
        invoice.vendor_tax_id_extracted = (fields.get('vendor_tax_id') or '')[:64]

        invoice.invoice_number = (fields.get('invoice_number') or '')[:120]
        invoice.invoice_date = _to_date(fields.get('invoice_date'))
        invoice.due_date = _to_date(fields.get('due_date'))
        invoice.po_number = (fields.get('po_number') or '')[:120]
        invoice.payment_terms = (fields.get('payment_terms') or '')[:120]
        invoice.currency = (fields.get('currency') or 'USD')[:10]

        invoice.subtotal = _to_decimal(fields.get('subtotal'))
        invoice.tax_amount = _to_decimal(fields.get('tax_amount'))
        invoice.discount_amount = _to_decimal(fields.get('discount_amount'))
        invoice.shipping_charges = _to_decimal(fields.get('shipping_charges'))
        invoice.grand_total = _to_decimal(fields.get('grand_total'))

        invoice.processing_stage = Invoice.STATUS_VALIDATING
        invoice.status = Invoice.STATUS_VALIDATING
        invoice.save()

        # Replace line items
        invoice.line_items.all().delete()
        line_objs = []
        for idx, item in enumerate(result.line_items or [], start=1):
            desc = (item.get('description') or '').strip()
            if not desc:
                continue
            line_objs.append(
                InvoiceLineItem(
                    invoice=invoice,
                    line_number=item.get('line_number') or idx,
                    description=desc,
                    quantity=_to_qty_decimal(item.get('quantity')),
                    unit_price=_to_decimal(item.get('unit_price')),
                    tax_amount=_to_decimal(item.get('tax_amount')),
                    line_total=_to_decimal(item.get('line_total')),
                    confidence_score=item.get('confidence_score'),
                    source_evidence=item.get('source_evidence') or '',
                )
            )
        if line_objs:
            InvoiceLineItem.objects.bulk_create(line_objs)

        ReviewHistory.objects.create(
            invoice=invoice,
            actor=actor,
            action=ReviewHistory.ACTION_EXTRACTED,
            changes={
                'provider': result.provider_name,
                'extraction_mode': result.extraction_mode,
                'average_confidence': result.average_confidence,
                'image_quality_score': result.image_quality_score,
                'processing_time_ms': result.processing_time_ms,
                'line_items_count': len(line_objs),
            },
            note=f'Extracted via {result.provider_name} in {result.processing_time_ms} ms.',
        )

    return invoice


def run_validation_stage(invoice: Invoice, actor=None) -> Invoice:
    """Run validation rules, explainable risk scoring, PO/GRN matching, and approval routing."""
    from approvals.services import initialize_or_refresh_workflow
    from procurement.matching import run_invoice_matching
    from risk_engine.engine import evaluate_invoice_risk

    run_invoice_validation(invoice, actor=actor)
    invoice.refresh_from_db()
    evaluate_invoice_risk(invoice)
    run_invoice_matching(invoice)
    initialize_or_refresh_workflow(invoice)
    invoice.refresh_from_db()
    return invoice


def process_invoice_full_pipeline(invoice: Invoice, actor=None) -> Invoice:
    """Execute extraction followed by business validation."""
    run_extraction_stage(invoice, actor=actor)
    return run_validation_stage(invoice, actor=None)
