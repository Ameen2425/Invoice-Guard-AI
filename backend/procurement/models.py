"""Purchase Orders, Goods Receipts, and 2-Way / 3-Way Invoice Matching models."""
from decimal import Decimal
from django.conf import settings
from django.db import models


class PurchaseOrder(models.Model):
    STATUS_DRAFT = 'draft'
    STATUS_ISSUED = 'issued'
    STATUS_PARTIAL = 'partially_received'
    STATUS_RECEIVED = 'received'
    STATUS_CLOSED = 'closed'

    STATUS_CHOICES = [
        (STATUS_DRAFT, 'Draft'),
        (STATUS_ISSUED, 'Issued'),
        (STATUS_PARTIAL, 'Partially Received'),
        (STATUS_RECEIVED, 'Fully Received'),
        (STATUS_CLOSED, 'Closed'),
    ]

    po_number = models.CharField(max_length=120, unique=True)
    vendor = models.ForeignKey(
        'vendors.Vendor',
        on_delete=models.PROTECT,
        related_name='purchase_orders',
    )
    department = models.CharField(max_length=120, default='General Municipal')
    currency = models.CharField(max_length=10, default='USD')
    order_date = models.DateField()
    expected_delivery_date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=32, choices=STATUS_CHOICES, default=STATUS_ISSUED, db_index=True)
    total_amount = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    notes = models.TextField(blank=True, default='')
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'ig_purchase_orders'
        ordering = ['-order_date', '-id']

    def recalculate_total(self):
        total = sum((li.line_total for li in self.line_items.all()), Decimal('0.00'))
        self.total_amount = total
        self.save(update_fields=['total_amount', 'updated_at'])

    def __str__(self):
        return f'{self.po_number} ({self.vendor.name})'


class PurchaseOrderLineItem(models.Model):
    purchase_order = models.ForeignKey(PurchaseOrder, on_delete=models.CASCADE, related_name='line_items')
    line_number = models.PositiveIntegerField(default=1)
    description = models.CharField(max_length=255)
    quantity = models.DecimalField(max_digits=12, decimal_places=3)
    unit_price = models.DecimalField(max_digits=14, decimal_places=2)
    line_total = models.DecimalField(max_digits=14, decimal_places=2)

    class Meta:
        db_table = 'ig_po_line_items'
        ordering = ['line_number', 'id']

    def save(self, *args, **kwargs):
        self.line_total = (self.quantity * self.unit_price).quantize(Decimal('0.01'))
        super().save(*args, **kwargs)


class GoodsReceipt(models.Model):
    grn_number = models.CharField(max_length=120, unique=True)
    purchase_order = models.ForeignKey(PurchaseOrder, on_delete=models.CASCADE, related_name='goods_receipts')
    received_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
    )
    received_date = models.DateField()
    notes = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'ig_goods_receipts'
        ordering = ['-received_date', '-id']


class GoodsReceiptLineItem(models.Model):
    goods_receipt = models.ForeignKey(GoodsReceipt, on_delete=models.CASCADE, related_name='line_items')
    po_line_item = models.ForeignKey(PurchaseOrderLineItem, on_delete=models.CASCADE, related_name='receipt_lines')
    quantity_received = models.DecimalField(max_digits=12, decimal_places=3)

    class Meta:
        db_table = 'ig_grn_line_items'


class InvoiceMatch(models.Model):
    TYPE_TWO_WAY = 'two_way'
    TYPE_THREE_WAY = 'three_way'
    TYPE_UNMATCHED = 'unmatched'

    TYPE_CHOICES = [
        (TYPE_TWO_WAY, '2-Way Match (PO + Invoice)'),
        (TYPE_THREE_WAY, '3-Way Match (PO + GRN + Invoice)'),
        (TYPE_UNMATCHED, 'Unmatched'),
    ]

    STATUS_MATCHED = 'matched'
    STATUS_PARTIAL = 'partial'
    STATUS_MISMATCH = 'mismatch'
    STATUS_UNMATCHED = 'unmatched'

    STATUS_CHOICES = [
        (STATUS_MATCHED, 'Matched'),
        (STATUS_PARTIAL, 'Partial Match'),
        (STATUS_MISMATCH, 'Mismatch'),
        (STATUS_UNMATCHED, 'Unmatched'),
    ]

    invoice = models.OneToOneField('invoices.Invoice', on_delete=models.CASCADE, related_name='match_record')
    purchase_order = models.ForeignKey(
        PurchaseOrder,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='invoice_matches',
    )
    goods_receipt = models.ForeignKey(
        GoodsReceipt,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='invoice_matches',
    )
    match_type = models.CharField(max_length=20, choices=TYPE_CHOICES, default=TYPE_UNMATCHED)
    match_status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_UNMATCHED, db_index=True)
    price_variance = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    quantity_variance = models.DecimalField(max_digits=12, decimal_places=3, default=Decimal('0.000'))
    comparison_summary = models.JSONField(default=dict, blank=True)
    notes = models.TextField(blank=True, default='')
    matched_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'ig_invoice_matches'


class InvoiceMatchException(models.Model):
    TYPE_MISSING_PO = 'missing_po'
    TYPE_QTY_MISMATCH = 'quantity_mismatch'
    TYPE_PRICE_MISMATCH = 'price_mismatch'
    TYPE_PARTIAL_DELIVERY = 'partial_delivery'
    TYPE_VENDOR_MISMATCH = 'vendor_mismatch'

    TYPE_CHOICES = [
        (TYPE_MISSING_PO, 'No Matching Purchase Order'),
        (TYPE_QTY_MISMATCH, 'Quantity Mismatch'),
        (TYPE_PRICE_MISMATCH, 'Price / Amount Mismatch'),
        (TYPE_PARTIAL_DELIVERY, 'Partial Delivery'),
        (TYPE_VENDOR_MISMATCH, 'PO Vendor Mismatch'),
    ]

    match = models.ForeignKey(InvoiceMatch, on_delete=models.CASCADE, related_name='exceptions')
    exception_type = models.CharField(max_length=32, choices=TYPE_CHOICES)
    expected_value = models.CharField(max_length=255, blank=True, default='')
    actual_value = models.CharField(max_length=255, blank=True, default='')
    reason = models.TextField()
    is_resolved = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'ig_invoice_match_exceptions'
