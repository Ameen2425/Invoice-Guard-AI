"""Validation configuration and invoice exception database models."""
from decimal import Decimal
from django.conf import settings
from django.db import models


class ValidationConfig(models.Model):
    rounding_tolerance = models.DecimalField(max_digits=6, decimal_places=2, default=Decimal('0.05'))
    duplicate_amount_tolerance = models.DecimalField(max_digits=6, decimal_places=2, default=Decimal('0.05'))
    low_confidence_threshold = models.FloatField(default=0.75)
    blur_threshold = models.FloatField(default=35.0)
    require_due_date = models.BooleanField(default=True)
    max_invoice_age_days = models.PositiveIntegerField(default=365)
    future_date_grace_days = models.PositiveIntegerField(default=7)
    updated_at = models.DateTimeField(auto_now=True)
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
    )

    class Meta:
        db_table = 'ig_validation_config'

    @classmethod
    def get_active(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def __str__(self):
        return f'Validation Config (tolerance={self.rounding_tolerance}, min_conf={self.low_confidence_threshold})'


class InvoiceException(models.Model):
    TYPE_DUPLICATE = 'potential_duplicate'
    TYPE_MISSING = 'missing_information'
    TYPE_INCORRECT_TOTAL = 'incorrect_total'
    TYPE_LOW_CONFIDENCE = 'low_confidence'
    TYPE_INVALID_DATES = 'invalid_dates'

    TYPE_CHOICES = [
        (TYPE_DUPLICATE, 'Potential Duplicate'),
        (TYPE_MISSING, 'Missing Information'),
        (TYPE_INCORRECT_TOTAL, 'Incorrect Total'),
        (TYPE_LOW_CONFIDENCE, 'Low Extraction Confidence'),
        (TYPE_INVALID_DATES, 'Invalid Dates'),
    ]

    SEVERITY_HIGH = 'high'
    SEVERITY_MEDIUM = 'medium'
    SEVERITY_LOW = 'low'

    SEVERITY_CHOICES = [
        (SEVERITY_HIGH, 'High'),
        (SEVERITY_MEDIUM, 'Medium'),
        (SEVERITY_LOW, 'Low'),
    ]

    invoice = models.ForeignKey(
        'invoices.Invoice',
        on_delete=models.CASCADE,
        related_name='exceptions',
    )
    related_invoice = models.ForeignKey(
        'invoices.Invoice',
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='duplicate_flagged_by',
    )
    exception_type = models.CharField(max_length=40, choices=TYPE_CHOICES, db_index=True)
    severity = models.CharField(max_length=16, choices=SEVERITY_CHOICES, default=SEVERITY_MEDIUM)
    field_name = models.CharField(max_length=64, blank=True, default='')
    reason = models.TextField()
    details = models.JSONField(default=dict, blank=True)
    is_resolved = models.BooleanField(default=False, db_index=True)
    resolved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='resolved_exceptions',
    )
    resolved_at = models.DateTimeField(null=True, blank=True)
    resolution_note = models.TextField(blank=True, default='')
    detected_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = 'ig_invoice_exceptions'
        ordering = ['is_resolved', '-detected_at', '-id']
        indexes = [
            models.Index(fields=['exception_type', 'is_resolved'], name='idx_exc_type_resolved'),
        ]

    def __str__(self):
        return f'{self.get_exception_type_display()} on Invoice #{self.invoice_id}'
