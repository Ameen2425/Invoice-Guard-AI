from django.contrib import admin
from .models import Invoice, InvoiceLineItem, ReviewHistory


class InvoiceLineItemInline(admin.TabularInline):
    model = InvoiceLineItem
    extra = 0


@admin.register(Invoice)
class InvoiceAdmin(admin.ModelAdmin):
    list_display = ('id', 'invoice_number', 'vendor', 'grand_total', 'status', 'review_status', 'is_demo_data', 'created_at')
    list_filter = ('status', 'review_status', 'is_demo_data')
    search_fields = ('invoice_number', 'vendor__name', 'vendor_name_extracted', 'original_filename')
    inlines = [InvoiceLineItemInline]


@admin.register(ReviewHistory)
class ReviewHistoryAdmin(admin.ModelAdmin):
    list_display = ('id', 'invoice', 'action', 'actor', 'created_at')
    list_filter = ('action',)
