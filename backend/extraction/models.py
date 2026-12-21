"""Extraction result, field-level confidence, and source evidence model."""
from django.db import models


class InvoiceExtraction(models.Model):
    MODE_LOCAL_OCR = 'local_ocr'
    MODE_GEMINI = 'gemini'
    MODE_OPENAI = 'openai'
    MODE_DEMO = 'demo'

    MODE_CHOICES = [
        (MODE_LOCAL_OCR, 'Local OCR + Spatial Parser'),
        (MODE_GEMINI, 'Google Gemini Vision/LLM'),
        (MODE_OPENAI, 'OpenAI Structured Extraction'),
        (MODE_DEMO, 'Demo Sample Mode'),
    ]

    invoice = models.OneToOneField(
        'invoices.Invoice',
        on_delete=models.CASCADE,
        related_name='extraction',
    )
    provider_name = models.CharField(max_length=80)
    extraction_mode = models.CharField(max_length=32, choices=MODE_CHOICES, default=MODE_LOCAL_OCR)
    raw_text = models.TextField(blank=True, default='')
    ocr_lines = models.JSONField(default=list, blank=True)
    structured_payload = models.JSONField(default=dict, blank=True)
    field_confidences = models.JSONField(default=dict, blank=True)
    source_evidence = models.JSONField(default=dict, blank=True)
    average_confidence = models.FloatField(null=True, blank=True)
    image_quality_score = models.FloatField(null=True, blank=True)
    is_blurry = models.BooleanField(default=False)
    processing_time_ms = models.PositiveIntegerField(default=0)
    error_message = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'ig_invoice_extractions'
        ordering = ['-created_at']

    def __str__(self):
        return f'Extraction for Invoice #{self.invoice_id} ({self.provider_name})'
