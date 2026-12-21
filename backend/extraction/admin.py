from django.contrib import admin
from .models import InvoiceExtraction


@admin.register(InvoiceExtraction)
class InvoiceExtractionAdmin(admin.ModelAdmin):
    list_display = ('invoice', 'provider_name', 'extraction_mode', 'average_confidence', 'is_blurry', 'processing_time_ms')
    list_filter = ('extraction_mode', 'is_blurry')
