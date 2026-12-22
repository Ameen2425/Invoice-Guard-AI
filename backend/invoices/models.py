"""Invoice, Line Item, and Audit History database models."""
import os
import uuid
from django.conf import settings
from django.db import models


def invoice_upload_path(instance, filename):
    ext = os.path.splitext(filename)[1].lower()
    safe_name = f'{uuid.uuid4().hex}{ext}'
    return os.path.join('invoices', safe_name)


class Invoice(models.Model):
    STATUS_UPLOADING = 'uploading'
    STATUS_READING = 'reading_document'
    STATUS_EXTRACTING = 'extracting_information'
    STATUS_VALIDATING = 'validating_information'
    STATUS_READY_FOR_REVIEW = 'ready_for_review'
    STATUS_NEEDS_REVIEW = 'needs_review'
    STATUS_POSSIBLE_DUPLICATE = 'possible_duplicate'
    STATUS_REVIEWED = 'reviewed'
    STATUS_REJECTED = 'rejected'
    STATUS_EXTRACTION_FAILED = 'extraction_failed'

    STATUS_CHOICES = [
        (STATUS_UPLOADING, 'Uploading'),
        (STATUS_READING, 'Reading Document'),
        (STATUS_EXTRACTING, 'Extracting Information'),
        (STATUS_VALIDATING, 'Validating Information'),
        (STATUS_READY_FOR_REVIEW, 'Ready for Review'),
        (STATUS_NEEDS_REVIEW, 'Needs Review'),
        (STATUS_POSSIBLE_DUPLICATE, 'Possible Duplicate'),
        (STATUS_REVIEWED, 'Reviewed'),
        (STATUS_REJECTED, 'Rejected'),
        (STATUS_EXTRACTION_FAILED, 'Extraction Failed'),
    ]

    REVIEW_UNREVIEWED = 'unreviewed'
    REVIEW_IN_REVIEW = 'in_review'
    REVIEW_APPROVED_FOR_ENTRY = 'approved_for_entry'
    REVIEW_REJECTED = 'rejected'

    REVIEW_STATUS_CHOICES = [
        (REVIEW_UNREVIEWED, 'Unreviewed'),
        (REVIEW_IN_REVIEW, 'In Review'),
        (REVIEW_APPROVED_FOR_ENTRY, 'Approved for Payment Entry'),
        (REVIEW_REJECTED, 'Rejected'),
    ]

    vendor = models.ForeignKey(
        'vendors.Vendor',
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='invoices',
    )
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name='uploaded_invoices',
    )
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='reviewed_invoices',
    )

    # Uploaded Document Metadata
    original_filename = models.CharField(max_length=255)
    file = models.FileField(upload_to=invoice_upload_path)
    file_mime_type = models.CharField(max_length=100, blank=True, default='')
    file_size = models.PositiveBigIntegerField(default=0)
    file_sha256 = models.CharField(max_length=64, db_index=True, blank=True, default='')
    page_count = models.PositiveIntegerField(default=1)

    # Extracted / Editable Vendor Details Snapshot
    vendor_name_extracted = models.CharField(max_length=255, blank=True, default='')
    vendor_address_extracted = models.TextField(blank=True, default='')
    vendor_email_extracted = models.CharField(max_length=254, blank=True, default='')
    vendor_tax_id_extracted = models.CharField(max_length=64, blank=True, default='')

    # Invoice Header Details (invoice_number is intentionally NOT globally unique)
    invoice_number = models.CharField(max_length=120, blank=True, default='', db_index=True)
    invoice_date = models.DateField(null=True, blank=True, db_index=True)
    due_date = models.DateField(null=True, blank=True, db_index=True)
    po_number = models.CharField(max_length=120, blank=True, default='')
    payment_terms = models.CharField(max_length=120, blank=True, default='')
    department = models.CharField(max_length=120, blank=True, default='General Municipal', db_index=True)
    currency = models.CharField(max_length=10, default='USD')

    # Financial Breakdown
    subtotal = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    tax_amount = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    discount_amount = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    shipping_charges = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    grand_total = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True, db_index=True)

    # Pipeline & Human Review State
    processing_stage = models.CharField(max_length=40, default=STATUS_UPLOADING)
    status = models.CharField(max_length=40, choices=STATUS_CHOICES, default=STATUS_UPLOADING, db_index=True)
    review_status = models.CharField(
        max_length=40,
        choices=REVIEW_STATUS_CHOICES,
        default=REVIEW_UNREVIEWED,
        db_index=True,
    )
    rejection_reason = models.TextField(blank=True, default='')
    reviewer_notes = models.TextField(blank=True, default='')
    manually_edited_fields = models.JSONField(default=list, blank=True)
    risk_score = models.PositiveSmallIntegerField(default=0, db_index=True)
    risk_level = models.CharField(max_length=16, default='low', db_index=True)
    matching_status = models.CharField(max_length=20, default='unmatched', db_index=True)
    approval_status = models.CharField(max_length=24, default='pending', db_index=True)
    is_demo_data = models.BooleanField(default=False, db_index=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'ig_invoices'
        ordering = ['-created_at', '-id']
        indexes = [
            models.Index(fields=['vendor', 'invoice_number'], name='idx_inv_vendor_num'),
            models.Index(fields=['status', 'created_at'], name='idx_inv_status_created'),
            models.Index(fields=['invoice_date', 'status'], name='idx_inv_date_status'),
        ]

    def __str__(self):
        label = self.invoice_number or f'#{self.pk}'
        vendor = self.vendor.name if self.vendor else (self.vendor_name_extracted or 'Unknown Vendor')
        return f'{label} — {vendor}'


class InvoiceLineItem(models.Model):
    invoice = models.ForeignKey(Invoice, on_delete=models.CASCADE, related_name='line_items')
    line_number = models.PositiveIntegerField(default=1)
    description = models.TextField()
    quantity = models.DecimalField(max_digits=12, decimal_places=3, null=True, blank=True)
    unit_price = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    tax_amount = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    line_total = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    confidence_score = models.FloatField(null=True, blank=True)
    source_evidence = models.TextField(blank=True, default='')
    is_manually_edited = models.BooleanField(default=False)

    class Meta:
        db_table = 'ig_invoice_line_items'
        ordering = ['line_number', 'id']

    def __str__(self):
        return f'Line {self.line_number}: {self.description[:40]}'


class ReviewHistory(models.Model):
    ACTION_UPLOADED = 'uploaded'
    ACTION_EXTRACTED = 'extracted'
    ACTION_VALIDATED = 'validated'
    ACTION_EDITED = 'edited'
    ACTION_EXCEPTION_RESOLVED = 'exception_resolved'
    ACTION_MARKED_REVIEWED = 'marked_reviewed'
    ACTION_REJECTED = 'rejected'
    ACTION_REVALIDATED = 'revalidated'

    ACTION_CHOICES = [
        (ACTION_UPLOADED, 'Uploaded Document'),
        (ACTION_EXTRACTED, 'AI/OCR Extraction Completed'),
        (ACTION_VALIDATED, 'Validation Executed'),
        (ACTION_EDITED, 'Fields Manually Edited'),
        (ACTION_EXCEPTION_RESOLVED, 'Exception Resolved'),
        (ACTION_MARKED_REVIEWED, 'Approved by Human Reviewer'),
        (ACTION_REJECTED, 'Rejected by Reviewer'),
        (ACTION_REVALIDATED, 'Re-validated After Edit'),
    ]

    invoice = models.ForeignKey(Invoice, on_delete=models.CASCADE, related_name='review_history')
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='review_actions',
    )
    action = models.CharField(max_length=40, choices=ACTION_CHOICES)
    changes = models.JSONField(default=dict, blank=True)
    note = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = 'ig_review_history'
        ordering = ['-created_at', '-id']

    def __str__(self):
        return f'Invoice #{self.invoice_id} - {self.action}'
