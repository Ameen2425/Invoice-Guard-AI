"""Immutable append-only enterprise audit log."""
from django.conf import settings
from django.db import models


class AuditEvent(models.Model):
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='audit_events',
    )
    event_type = models.CharField(max_length=80, db_index=True)
    entity_type = models.CharField(max_length=64, db_index=True)
    entity_id = models.CharField(max_length=64, blank=True, default='')
    summary = models.CharField(max_length=255)
    metadata = models.JSONField(default=dict, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = 'ig_audit_events'
        ordering = ['-created_at', '-id']

    @classmethod
    def record(cls, event_type: str, entity_type: str, entity_id, summary: str, actor=None, metadata=None, ip_address=None):
        return cls.objects.create(
            actor=actor,
            event_type=event_type[:80],
            entity_type=entity_type[:64],
            entity_id=str(entity_id or '')[:64],
            summary=summary[:255],
            metadata=metadata or {},
            ip_address=ip_address,
        )
