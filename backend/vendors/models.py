"""Vendor database model."""
from django.db import models
from .services import normalize_tax_id, normalize_vendor_name


class Vendor(models.Model):
    name = models.CharField(max_length=255)
    normalized_name = models.CharField(max_length=255, db_index=True)
    tax_id = models.CharField(max_length=64, blank=True, default='')
    normalized_tax_id = models.CharField(max_length=64, blank=True, default='', db_index=True)
    email = models.EmailField(blank=True, default='')
    phone = models.CharField(max_length=50, blank=True, default='')
    address = models.TextField(blank=True, default='')
    vendor_code = models.CharField(max_length=50, blank=True, default='')
    is_verified = models.BooleanField(default=False)
    notes = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'ig_vendors'
        ordering = ['name', 'id']
        indexes = [
            models.Index(fields=['normalized_name'], name='idx_vendor_norm_name'),
            models.Index(fields=['normalized_tax_id'], name='idx_vendor_norm_tax'),
        ]

    def save(self, *args, **kwargs):
        self.normalized_name = normalize_vendor_name(self.name)[:255]
        self.normalized_tax_id = normalize_tax_id(self.tax_id)[:64]
        if not self.vendor_code and self.pk is None:
            # Temporary placeholder replaced or retained cleanly
            pass
        super().save(*args, **kwargs)
        if not self.vendor_code:
            self.vendor_code = f'VND-{self.pk:04d}'
            Vendor.objects.filter(pk=self.pk).update(vendor_code=self.vendor_code)

    def __str__(self):
        return self.name
