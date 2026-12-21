from django.contrib import admin
from .models import Vendor


@admin.register(Vendor)
class VendorAdmin(admin.ModelAdmin):
    list_display = ('vendor_code', 'name', 'tax_id', 'email', 'is_verified', 'created_at')
    search_fields = ('name', 'normalized_name', 'tax_id', 'email', 'vendor_code')
    list_filter = ('is_verified',)
