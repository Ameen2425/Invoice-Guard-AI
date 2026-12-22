from rest_framework import serializers
from .models import ApprovalAction, ApprovalRule, ApprovalWorkflow


class ApprovalRuleSerializer(serializers.ModelSerializer):
    class Meta:
        model = ApprovalRule
        fields = [
            'id',
            'name',
            'min_amount',
            'max_amount',
            'department',
            'required_role',
            'step_order',
            'require_separation_of_duties',
            'is_active',
        ]


class ApprovalActionSerializer(serializers.ModelSerializer):
    actor_username = serializers.CharField(source='actor.username', read_only=True, default='System')

    class Meta:
        model = ApprovalAction
        fields = ['id', 'step_order', 'actor', 'actor_username', 'decision', 'comment', 'created_at']


class ApprovalWorkflowSerializer(serializers.ModelSerializer):
    actions = ApprovalActionSerializer(many=True, read_only=True)
    invoice_number = serializers.CharField(source='invoice.invoice_number', read_only=True)
    grand_total = serializers.DecimalField(source='invoice.grand_total', max_digits=14, decimal_places=2, read_only=True)
    currency = serializers.CharField(source='invoice.currency', read_only=True)
    department = serializers.CharField(source='invoice.department', read_only=True)
    vendor_name = serializers.SerializerMethodField()
    risk_score = serializers.IntegerField(source='invoice.risk_score', read_only=True)
    delegated_to_username = serializers.CharField(source='delegated_to.username', read_only=True, default=None)

    class Meta:
        model = ApprovalWorkflow
        fields = [
            'id',
            'invoice',
            'invoice_number',
            'vendor_name',
            'department',
            'grand_total',
            'currency',
            'risk_score',
            'status',
            'current_step',
            'total_steps',
            'assigned_to',
            'delegated_to',
            'delegated_to_username',
            'due_at',
            'completed_at',
            'created_at',
            'updated_at',
            'actions',
        ]

    def get_vendor_name(self, obj):
        inv = obj.invoice
        return inv.vendor.name if inv.vendor else (inv.vendor_name_extracted or 'Unknown Vendor')
