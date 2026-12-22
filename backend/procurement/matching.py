"""2-Way (PO vs Invoice) and 3-Way (PO vs GRN vs Invoice) matching engine."""
from decimal import Decimal
from django.db.models import Sum

from invoices.models import Invoice
from validation.models import ValidationConfig
from .models import GoodsReceiptLineItem, InvoiceMatch, InvoiceMatchException, PurchaseOrder


def run_invoice_matching(invoice: Invoice, purchase_order: PurchaseOrder = None) -> InvoiceMatch:
    """
    Match an Invoice against its PurchaseOrder and any GoodsReceipts (3-way when GRN exists,
    2-way when PO exists without GRN, or unmatched if no PO matches invoice.po_number).
    """
    config = ValidationConfig.get_active()
    tolerance = config.rounding_tolerance

    match_obj, _ = InvoiceMatch.objects.get_or_create(invoice=invoice)
    match_obj.exceptions.all().delete()

    if purchase_order is None and (invoice.po_number or '').strip():
        purchase_order = PurchaseOrder.objects.filter(
            po_number__iexact=invoice.po_number.strip()
        ).prefetch_related('line_items', 'goods_receipts').first()

    if purchase_order is None:
        match_obj.purchase_order = None
        match_obj.goods_receipt = None
        match_obj.match_type = InvoiceMatch.TYPE_UNMATCHED
        match_obj.match_status = InvoiceMatch.STATUS_UNMATCHED
        match_obj.price_variance = Decimal('0.00')
        match_obj.quantity_variance = Decimal('0.000')
        match_obj.comparison_summary = {
            'po_number': invoice.po_number or None,
            'message': 'No matching Purchase Order found in procurement register.',
        }
        match_obj.save()

        if (invoice.po_number or '').strip():
            InvoiceMatchException.objects.create(
                match=match_obj,
                exception_type=InvoiceMatchException.TYPE_MISSING_PO,
                expected_value=invoice.po_number,
                actual_value='Not found',
                reason=f'Invoice references PO "{invoice.po_number}", which does not exist in Procurement.',
            )

        if invoice.matching_status != InvoiceMatch.STATUS_UNMATCHED:
            invoice.matching_status = InvoiceMatch.STATUS_UNMATCHED
            invoice.save(update_fields=['matching_status', 'updated_at'])
        return match_obj

    latest_grn = purchase_order.goods_receipts.order_by('-received_date', '-id').first()
    match_type = InvoiceMatch.TYPE_THREE_WAY if latest_grn else InvoiceMatch.TYPE_TWO_WAY

    po_lines = list(purchase_order.line_items.all())
    inv_lines = list(invoice.line_items.all())

    po_qty_total = sum((li.quantity for li in po_lines), Decimal('0.000'))
    inv_qty_total = sum((li.quantity or Decimal('0.000') for li in inv_lines), Decimal('0.000'))

    grn_qty_total = Decimal('0.000')
    if latest_grn:
        agg = GoodsReceiptLineItem.objects.filter(
            goods_receipt__purchase_order=purchase_order
        ).aggregate(total=Sum('quantity_received'))
        grn_qty_total = agg['total'] or Decimal('0.000')

    inv_base_amount = invoice.subtotal if invoice.subtotal is not None else (invoice.grand_total or Decimal('0.00'))
    price_var = (inv_base_amount - purchase_order.total_amount).quantize(Decimal('0.01'))
    ref_qty = grn_qty_total if latest_grn else po_qty_total
    qty_var = (inv_qty_total - ref_qty).quantize(Decimal('0.001'))

    issues = []

    # Vendor alignment check
    if invoice.vendor_id and purchase_order.vendor_id and invoice.vendor_id != purchase_order.vendor_id:
        issues.append(
            InvoiceMatchException(
                match=match_obj,
                exception_type=InvoiceMatchException.TYPE_VENDOR_MISMATCH,
                expected_value=purchase_order.vendor.name,
                actual_value=invoice.vendor.name,
                reason=f'PO {purchase_order.po_number} belongs to "{purchase_order.vendor.name}", but invoice vendor is "{invoice.vendor.name}".',
            )
        )

    # Amount / Price variance check
    if abs(price_var) > tolerance:
        issues.append(
            InvoiceMatchException(
                match=match_obj,
                exception_type=InvoiceMatchException.TYPE_PRICE_MISMATCH,
                expected_value=f'{purchase_order.currency} {purchase_order.total_amount:.2f}',
                actual_value=f'{invoice.currency} {inv_base_amount:.2f}',
                reason=f'Invoice amount ({inv_base_amount:.2f}) differs from PO {purchase_order.po_number} ({purchase_order.total_amount:.2f}) by {price_var:+.2f}.',
            )
        )

    # Quantity check (against GRN when 3-way, else PO)
    if inv_lines and ref_qty > Decimal('0.000') and abs(qty_var) > Decimal('0.001'):
        exc_type = (
            InvoiceMatchException.TYPE_PARTIAL_DELIVERY
            if latest_grn and grn_qty_total < po_qty_total
            else InvoiceMatchException.TYPE_QTY_MISMATCH
        )
        issues.append(
            InvoiceMatchException(
                match=match_obj,
                exception_type=exc_type,
                expected_value=f'{ref_qty} unit(s) {"received" if latest_grn else "ordered"}',
                actual_value=f'{inv_qty_total} unit(s) invoiced',
                reason=f'Invoiced quantity ({inv_qty_total}) does not match {"received GRN" if latest_grn else "PO"} quantity ({ref_qty}).',
            )
        )

    if issues:
        InvoiceMatchException.objects.bulk_create(issues)
        m_status = (
            InvoiceMatch.STATUS_PARTIAL
            if all(i.exception_type == InvoiceMatchException.TYPE_PARTIAL_DELIVERY for i in issues)
            else InvoiceMatch.STATUS_MISMATCH
        )
    else:
        m_status = InvoiceMatch.STATUS_MATCHED

    match_obj.purchase_order = purchase_order
    match_obj.goods_receipt = latest_grn
    match_obj.match_type = match_type
    match_obj.match_status = m_status
    match_obj.price_variance = price_var
    match_obj.quantity_variance = qty_var
    match_obj.comparison_summary = {
        'po_number': purchase_order.po_number,
        'po_total': str(purchase_order.total_amount),
        'po_qty': str(po_qty_total),
        'grn_number': latest_grn.grn_number if latest_grn else None,
        'grn_qty': str(grn_qty_total) if latest_grn else None,
        'invoice_amount': str(inv_base_amount),
        'invoice_qty': str(inv_qty_total),
        'price_variance': str(price_var),
        'quantity_variance': str(qty_var),
    }
    match_obj.save()

    if invoice.matching_status != m_status:
        invoice.matching_status = m_status
        invoice.save(update_fields=['matching_status', 'updated_at'])

    return match_obj
