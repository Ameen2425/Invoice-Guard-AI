from rest_framework import generics, permissions, serializers
from django.urls import path
from .models import AuditEvent


class AuditEventSerializer(serializers.ModelSerializer):
    actor_username = serializers.CharField(source='actor.username', read_only=True, default='System')

    class Meta:
        model = AuditEvent
        fields = ['id', 'actor', 'actor_username', 'event_type', 'entity_type', 'entity_id', 'summary', 'metadata', 'ip_address', 'created_at']


class AuditEventListView(generics.ListAPIView):
    """Strictly read-only audit log endpoint; ordinary users cannot create, edit, or delete audit events."""
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = AuditEventSerializer

    def get_queryset(self):
        qs = AuditEvent.objects.select_related('actor').all()
        etype = self.request.query_params.get('event_type', '').strip()
        if etype:
            qs = qs.filter(event_type=etype)
        return qs


urlpatterns = [
    path('', AuditEventListView.as_view(), name='audit-list'),
]
