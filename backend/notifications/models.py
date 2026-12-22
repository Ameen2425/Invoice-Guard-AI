"""In-app notifications for high-risk alerts, approvals, rejections, and vendor changes."""
from django.conf import settings
from django.db import models


class Notification(models.Model):
    CATEGORY_PROCESSING = 'processing'
    CATEGORY_RISK = 'high_risk'
    CATEGORY_APPROVAL = 'approval'
    CATEGORY_VENDOR = 'vendor_change'

    CATEGORY_CHOICES = [
        (CATEGORY_PROCESSING, 'Processing Completed'),
        (CATEGORY_RISK, 'High Risk Alert'),
        (CATEGORY_APPROVAL, 'Approval / Rejection'),
        (CATEGORY_VENDOR, 'Vendor Change'),
    ]

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='notifications',
    )
    category = models.CharField(max_length=24, choices=CATEGORY_CHOICES, default=CATEGORY_PROCESSING)
    title = models.CharField(max_length=160)
    message = models.TextField()
    link = models.CharField(max_length=255, blank=True, default='')
    is_read = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = 'ig_notifications'
        ordering = ['is_read', '-created_at', '-id']
