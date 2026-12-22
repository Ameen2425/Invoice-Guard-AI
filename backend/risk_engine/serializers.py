from rest_framework import serializers
from .models import RiskAssessment, RiskFinding


class RiskFindingSerializer(serializers.ModelSerializer):
    class Meta:
        model = RiskFinding
        fields = [
            'id',
            'rule_code',
            'title',
            'explanation',
            'expected_value',
            'actual_value',
            'points',
            'severity',
            'suggested_action',
        ]


class RiskAssessmentSerializer(serializers.ModelSerializer):
    findings = RiskFindingSerializer(many=True, read_only=True)
    invoice_number = serializers.CharField(source='invoice.invoice_number', read_only=True)
    vendor_name = serializers.SerializerMethodField()
    grand_total = serializers.DecimalField(source='invoice.grand_total', max_digits=14, decimal_places=2, read_only=True)
    currency = serializers.CharField(source='invoice.currency', read_only=True)

    class Meta:
        model = RiskAssessment
        fields = [
            'id',
            'invoice',
            'invoice_number',
            'vendor_name',
            'grand_total',
            'currency',
            'score',
            'risk_level',
            'recommended_action',
            'summary',
            'methodology_note',
            'evaluated_at',
            'findings',
        ]

    def get_vendor_name(self, obj):
        inv = obj.invoice
        return inv.vendor.name if inv.vendor else (inv.vendor_name_extracted or 'Unknown Vendor')
