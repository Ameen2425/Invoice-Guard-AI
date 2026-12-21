"""Core business validation engine: duplicate detection, financial math, missing fields, dates, confidence."""
import re
from datetime import timedelta
from decimal import Decimal
from typing import List, Optional

from django.utils import timezone

from invoices.models import Invoice, ReviewHistory
from vendors.services import normalize_tax_id, normalize_vendor_name
from .models import InvoiceException, ValidationConfig


def normalize_invoice_number(value: Optional[str]) -> str:
    if not value:
        return ''
    return re.sub(r'[^A-Za-z0-9]', '', str(value).strip()).upper()


def _invoice_vendor_keys(invoice: Invoice) -> tuple[str, str]:
    name = invoice.vendor.name if invoice.vendor else invoice.vendor_name_extracted
    tax_id = invoice.vendor.tax_id if invoice.vendor else invoice.vendor_tax_id_extracted
    return normalize_vendor_name(name), normalize_tax_id(tax_id)


def _vendors_match(inv_a: Invoice, inv_b: Invoice) -> tuple[bool, str]:
    if inv_a.vendor_id and inv_b.vendor_id and inv_a.vendor_id == inv_b.vendor_id:
        return True, 'linked vendor record'

    name_a, tax_a = _invoice_vendor_keys(inv_a)
    name_b, tax_b = _invoice_vendor_keys(inv_b)

    if tax_a and tax_b and tax_a == tax_b:
        return True, 'normalized vendor Tax ID'
    if name_a and name_b and name_a == name_b:
        return True, 'normalized vendor name'
    return False, ''


def run_invoice_validation(
    invoice: Invoice,
    actor=None,
    preserve_resolved: bool = True,
    record_history: bool = True,
) -> List[InvoiceException]:
    """
    Execute all 5 validation checks on an Invoice and persist InvoiceException records.
    Returns the list of active (unresolved) exceptions after validation.
    """
    config = ValidationConfig.get_active()
    manually_edited = set(invoice.manually_edited_fields or [])

    # Track previously resolved exceptions by (exception_type, field_name) if human explicitly resolved them
    previously_resolved = {}
    if preserve_resolved:
        for exc in invoice.exceptions.filter(is_resolved=True):
            previously_resolved[(exc.exception_type, exc.field_name)] = exc

    # Clear unresolved exceptions before recomputing fresh validation state
    invoice.exceptions.filter(is_resolved=False).delete()

    new_exceptions: List[InvoiceException] = []

    def add_exception(
        exc_type: str,
        severity: str,
        field_name: str,
        reason: str,
        details: Optional[dict] = None,
        related_invoice: Optional[Invoice] = None,
    ):
        # If the reviewer explicitly marked this exact exception resolved with a note, keep it resolved unless it's a math/duplicate mismatch that got newly triggered
        key = (exc_type, field_name)
        if key in previously_resolved and exc_type in (
            InvoiceException.TYPE_LOW_CONFIDENCE,
            InvoiceException.TYPE_INVALID_DATES,
        ):
            return
        new_exceptions.append(
            InvoiceException(
                invoice=invoice,
                related_invoice=related_invoice,
                exception_type=exc_type,
                severity=severity,
                field_name=field_name,
                reason=reason,
                details=details or {},
            )
        )

    # ---------------------------------------------------------
    # A. DUPLICATE DETECTION (Vendor Identity + Invoice # + Amount, or File Hash)
    # ---------------------------------------------------------
    norm_num = normalize_invoice_number(invoice.invoice_number)
    candidates = Invoice.objects.exclude(pk=invoice.pk).exclude(status=Invoice.STATUS_REJECTED).select_related('vendor')

    duplicate_matched = False
    if norm_num:
        for cand in candidates:
            cand_norm_num = normalize_invoice_number(cand.invoice_number)
            if not cand_norm_num or cand_norm_num != norm_num:
                continue

            vendor_same, vendor_match_basis = _vendors_match(invoice, cand)
            if not vendor_same:
                continue

            # Compare amounts within configurable tolerance
            if invoice.grand_total is not None and cand.grand_total is not None:
                diff = abs(invoice.grand_total - cand.grand_total)
                if diff > config.duplicate_amount_tolerance:
                    continue
                amount_desc = f'matching amount ({invoice.currency} {cand.grand_total:.2f}, diff {diff:.2f})'
            elif invoice.grand_total is None and cand.grand_total is None:
                amount_desc = 'both missing grand total'
            else:
                continue

            cand_vendor_label = cand.vendor.name if cand.vendor else (cand.vendor_name_extracted or 'Unknown Vendor')
            add_exception(
                exc_type=InvoiceException.TYPE_DUPLICATE,
                severity=InvoiceException.SEVERITY_HIGH,
                field_name='invoice_number',
                related_invoice=cand,
                reason=(
                    f'Potential duplicate of Invoice #{cand.invoice_number or cand.pk} from '
                    f'"{cand_vendor_label}" ({vendor_match_basis}), matching invoice number '
                    f'"{cand.invoice_number}" and {amount_desc}.'
                ),
                details={
                    'matched_invoice_id': cand.pk,
                    'matched_invoice_number': cand.invoice_number,
                    'matched_vendor_name': cand_vendor_label,
                    'matched_invoice_date': cand.invoice_date.isoformat() if cand.invoice_date else None,
                    'matched_grand_total': str(cand.grand_total) if cand.grand_total is not None else None,
                    'vendor_match_basis': vendor_match_basis,
                },
            )
            duplicate_matched = True
            break

    # Secondary duplicate check: identical uploaded document binary SHA-256
    if not duplicate_matched and invoice.file_sha256:
        hash_match = candidates.filter(file_sha256=invoice.file_sha256).first()
        if hash_match:
            cand_vendor_label = hash_match.vendor.name if hash_match.vendor else (hash_match.vendor_name_extracted or 'Unknown Vendor')
            add_exception(
                exc_type=InvoiceException.TYPE_DUPLICATE,
                severity=InvoiceException.SEVERITY_HIGH,
                field_name='file',
                related_invoice=hash_match,
                reason=(
                    f'Exact document file checksum (SHA-256) matches previously uploaded Invoice '
                    f'#{hash_match.invoice_number or hash_match.pk} ({cand_vendor_label}).'
                ),
                details={
                    'matched_invoice_id': hash_match.pk,
                    'matched_invoice_number': hash_match.invoice_number,
                    'matched_vendor_name': cand_vendor_label,
                    'matched_invoice_date': hash_match.invoice_date.isoformat() if hash_match.invoice_date else None,
                    'matched_grand_total': str(hash_match.grand_total) if hash_match.grand_total is not None else None,
                    'vendor_match_basis': 'identical file SHA-256 checksum',
                },
            )

    # ---------------------------------------------------------
    # B. FINANCIAL VALIDATION
    # ---------------------------------------------------------
    if invoice.subtotal is not None and invoice.grand_total is not None:
        tax = invoice.tax_amount or Decimal('0.00')
        shipping = invoice.shipping_charges or Decimal('0.00')
        discount = invoice.discount_amount or Decimal('0.00')
        expected_total = invoice.subtotal + tax + shipping - discount
        delta = abs(expected_total - invoice.grand_total)

        if delta > config.rounding_tolerance:
            add_exception(
                exc_type=InvoiceException.TYPE_INCORRECT_TOTAL,
                severity=InvoiceException.SEVERITY_HIGH,
                field_name='grand_total',
                reason=(
                    f'Financial mismatch: Subtotal ({invoice.subtotal:.2f}) + Tax ({tax:.2f}) '
                    f'+ Shipping ({shipping:.2f}) - Discount ({discount:.2f}) = {expected_total:.2f}, '
                    f'but Grand Total on invoice is {invoice.grand_total:.2f} (variance: {delta:.2f}, '
                    f'tolerance: {config.rounding_tolerance:.2f}).'
                ),
                details={
                    'expected_total': str(expected_total),
                    'actual_total': str(invoice.grand_total),
                    'variance': str(delta),
                    'tolerance': str(config.rounding_tolerance),
                },
            )

    # Line item consistency checks
    line_items = list(invoice.line_items.all())
    if line_items:
        line_sum = Decimal('0.00')
        has_line_totals = False
        for item in line_items:
            if item.line_total is not None:
                has_line_totals = True
                line_sum += item.line_total
                if item.quantity is not None and item.unit_price is not None:
                    expected_line = (item.quantity * item.unit_price).quantize(Decimal('0.01'))
                    expected_with_tax = expected_line + (item.tax_amount or Decimal('0.00'))
                    if (
                        abs(expected_line - item.line_total) > config.rounding_tolerance
                        and abs(expected_with_tax - item.line_total) > config.rounding_tolerance
                    ):
                        add_exception(
                            exc_type=InvoiceException.TYPE_INCORRECT_TOTAL,
                            severity=InvoiceException.SEVERITY_MEDIUM,
                            field_name='line_items',
                            reason=(
                                f'Line {item.line_number} ("{item.description[:40]}") math mismatch: '
                                f'{item.quantity} × {item.unit_price:.2f} = {expected_line:.2f}, '
                                f'but line total is {item.line_total:.2f}.'
                            ),
                            details={
                                'line_number': item.line_number,
                                'expected_line_total': str(expected_line),
                                'actual_line_total': str(item.line_total),
                            },
                        )

        if has_line_totals and invoice.subtotal is not None:
            sub_delta = abs(line_sum - invoice.subtotal)
            if sub_delta > config.rounding_tolerance:
                add_exception(
                    exc_type=InvoiceException.TYPE_INCORRECT_TOTAL,
                    severity=InvoiceException.SEVERITY_HIGH,
                    field_name='subtotal',
                    reason=(
                        f'Line items sum ({line_sum:.2f}) does not match invoice subtotal '
                        f'({invoice.subtotal:.2f}; variance: {sub_delta:.2f}).'
                    ),
                    details={
                        'line_items_sum': str(line_sum),
                        'subtotal': str(invoice.subtotal),
                        'variance': str(sub_delta),
                    },
                )

    # ---------------------------------------------------------
    # C. MISSING INFORMATION
    # ---------------------------------------------------------
    has_vendor_name = bool((invoice.vendor and invoice.vendor.name) or (invoice.vendor_name_extracted or '').strip())
    if not has_vendor_name:
        add_exception(
            exc_type=InvoiceException.TYPE_MISSING,
            severity=InvoiceException.SEVERITY_HIGH,
            field_name='vendor_name',
            reason='Required vendor name could not be identified on the invoice.',
        )

    if not (invoice.invoice_number or '').strip():
        add_exception(
            exc_type=InvoiceException.TYPE_MISSING,
            severity=InvoiceException.SEVERITY_HIGH,
            field_name='invoice_number',
            reason='Required invoice number is missing from the document.',
        )

    if invoice.invoice_date is None:
        add_exception(
            exc_type=InvoiceException.TYPE_MISSING,
            severity=InvoiceException.SEVERITY_MEDIUM,
            field_name='invoice_date',
            reason='Required invoice date is missing or unreadable.',
        )

    if config.require_due_date and invoice.due_date is None:
        add_exception(
            exc_type=InvoiceException.TYPE_MISSING,
            severity=InvoiceException.SEVERITY_MEDIUM,
            field_name='due_date',
            reason='Payment due date is missing (required by accounts payable policy).',
        )

    if invoice.grand_total is None:
        add_exception(
            exc_type=InvoiceException.TYPE_MISSING,
            severity=InvoiceException.SEVERITY_HIGH,
            field_name='grand_total',
            reason='Grand total payable amount is missing or could not be extracted.',
        )

    # ---------------------------------------------------------
    # D. DATE VALIDATION
    # ---------------------------------------------------------
    today = timezone.localdate()
    if invoice.invoice_date and invoice.due_date and invoice.due_date < invoice.invoice_date:
        add_exception(
            exc_type=InvoiceException.TYPE_INVALID_DATES,
            severity=InvoiceException.SEVERITY_HIGH,
            field_name='due_date',
            reason=(
                f'Invalid date sequence: Due Date ({invoice.due_date.isoformat()}) is earlier than '
                f'Invoice Date ({invoice.invoice_date.isoformat()}).'
            ),
            details={
                'invoice_date': invoice.invoice_date.isoformat(),
                'due_date': invoice.due_date.isoformat(),
            },
        )

    if invoice.invoice_date:
        max_future = today + timedelta(days=config.future_date_grace_days)
        min_past = today - timedelta(days=config.max_invoice_age_days)
        if invoice.invoice_date > max_future:
            add_exception(
                exc_type=InvoiceException.TYPE_INVALID_DATES,
                severity=InvoiceException.SEVERITY_MEDIUM,
                field_name='invoice_date',
                reason=(
                    f'Invoice date ({invoice.invoice_date.isoformat()}) is more than '
                    f'{config.future_date_grace_days} days in the future.'
                ),
            )
        elif invoice.invoice_date < min_past:
            add_exception(
                exc_type=InvoiceException.TYPE_INVALID_DATES,
                severity=InvoiceException.SEVERITY_LOW,
                field_name='invoice_date',
                reason=(
                    f'Invoice date ({invoice.invoice_date.isoformat()}) is older than '
                    f'{config.max_invoice_age_days} days and requires stale-invoice verification.'
                ),
            )

    # ---------------------------------------------------------
    # E. CONFIDENCE & SCAN CLARITY VALIDATION
    # ---------------------------------------------------------
    extraction = getattr(invoice, 'extraction', None)
    if extraction is not None:
        if extraction.is_blurry and 'document_quality' not in manually_edited:
            add_exception(
                exc_type=InvoiceException.TYPE_LOW_CONFIDENCE,
                severity=InvoiceException.SEVERITY_HIGH,
                field_name='document_quality',
                reason=(
                    f'Scan appears blurry or low-resolution (sharpness score '
                    f'{extraction.image_quality_score:.1f}/100, minimum threshold {config.blur_threshold:.1f}). '
                    f'Manual side-by-side verification is required.'
                ),
                details={
                    'image_quality_score': extraction.image_quality_score,
                    'blur_threshold': config.blur_threshold,
                },
            )

        confs = extraction.field_confidences or {}
        monitored_fields = [
            ('vendor_name', 'Vendor Name'),
            ('invoice_number', 'Invoice Number'),
            ('invoice_date', 'Invoice Date'),
            ('due_date', 'Due Date'),
            ('subtotal', 'Subtotal'),
            ('tax_amount', 'Tax Amount'),
            ('grand_total', 'Grand Total'),
        ]
        for field_key, label in monitored_fields:
            if field_key in manually_edited:
                continue
            score = confs.get(field_key)
            if score is not None and score < config.low_confidence_threshold:
                add_exception(
                    exc_type=InvoiceException.TYPE_LOW_CONFIDENCE,
                    severity=InvoiceException.SEVERITY_MEDIUM,
                    field_name=field_key,
                    reason=(
                        f'Low OCR/AI extraction confidence for {label} ({score * 100:.0f}%, '
                        f'below threshold {config.low_confidence_threshold * 100:.0f}%). Please verify against original document.'
                    ),
                    details={
                        'confidence': score,
                        'threshold': config.low_confidence_threshold,
                    },
                )

    if new_exceptions:
        InvoiceException.objects.bulk_create(new_exceptions)

    # Update Invoice status unless already explicitly approved or rejected by human reviewer
    unresolved = list(invoice.exceptions.filter(is_resolved=False))
    if invoice.status not in (Invoice.STATUS_REVIEWED, Invoice.STATUS_REJECTED):
        if any(e.exception_type == InvoiceException.TYPE_DUPLICATE for e in unresolved):
            invoice.status = Invoice.STATUS_POSSIBLE_DUPLICATE
        elif unresolved:
            invoice.status = Invoice.STATUS_NEEDS_REVIEW
        else:
            invoice.status = Invoice.STATUS_READY_FOR_REVIEW
        invoice.processing_stage = invoice.status
        invoice.save(update_fields=['status', 'processing_stage', 'updated_at'])

    if record_history:
        ReviewHistory.objects.create(
            invoice=invoice,
            actor=actor,
            action=ReviewHistory.ACTION_VALIDATED if actor is None else ReviewHistory.ACTION_REVALIDATED,
            changes={
                'unresolved_exception_count': len(unresolved),
                'exception_types': sorted({e.exception_type for e in unresolved}),
                'resulting_status': invoice.status,
            },
            note=f'Validation completed with {len(unresolved)} active warning(s).',
        )

    return unresolved
