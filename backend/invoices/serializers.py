"""Serializers for Invoices, Line Items, Extractions, Review History, and Edits."""
from rest_framework import serializers

from extraction.models import InvoiceExtraction
from validation.serializers import InvoiceExceptionSerializer
from vendors.services import resolve_or_create_vendor
from .models import Invoice, InvoiceLineItem, ReviewHistory


class InvoiceLineItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = InvoiceLineItem
        fields = [
            'id',
            'line_number',
            'description',
            'quantity',
            'unit_price',
            'tax_amount',
            'line_total',
            'confidence_score',
            'source_evidence',
            'is_manually_edited',
        ]


class InvoiceExtractionSerializer(serializers.ModelSerializer):
    mode_display = serializers.CharField(source='get_extraction_mode_display', read_only=True)

    class Meta:
        model = InvoiceExtraction
        fields = [
            'id',
            'provider_name',
            'extraction_mode',
            'mode_display',
            'raw_text',
            'structured_payload',
            'field_confidences',
            'source_evidence',
            'average_confidence',
            'image_quality_score',
            'is_blurry',
            'processing_time_ms',
            'error_message',
            'created_at',
            'updated_at',
        ]


class ReviewHistorySerializer(serializers.ModelSerializer):
    actor_username = serializers.CharField(source='actor.username', read_only=True, default='System')
    actor_name = serializers.SerializerMethodField()
    action_display = serializers.CharField(source='get_action_display', read_only=True)

    class Meta:
        model = ReviewHistory
        fields = ['id', 'action', 'action_display', 'actor', 'actor_username', 'actor_name', 'changes', 'note', 'created_at']

    def get_actor_name(self, obj):
        if not obj.actor:
            return 'Automated Pipeline'
        full = f'{obj.actor.first_name} {obj.actor.last_name}'.strip()
        return full or obj.actor.username


class InvoiceListSerializer(serializers.ModelSerializer):
    vendor_name = serializers.SerializerMethodField()
    vendor_code = serializers.CharField(source='vendor.vendor_code', read_only=True, default='')
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    review_status_display = serializers.CharField(source='get_review_status_display', read_only=True)
    open_exceptions_count = serializers.SerializerMethodField()
    average_confidence = serializers.SerializerMethodField()
    extraction_mode = serializers.SerializerMethodField()
    uploaded_by_username = serializers.CharField(source='uploaded_by.username', read_only=True)

    class Meta:
        model = Invoice
        fields = [
            'id',
            'original_filename',
            'file_mime_type',
            'file_size',
            'page_count',
            'vendor',
            'vendor_code',
            'vendor_name',
            'vendor_name_extracted',
            'invoice_number',
            'invoice_date',
            'due_date',
            'po_number',
            'payment_terms',
            'department',
            'currency',
            'subtotal',
            'tax_amount',
            'discount_amount',
            'shipping_charges',
            'grand_total',
            'processing_stage',
            'status',
            'status_display',
            'review_status',
            'review_status_display',
            'open_exceptions_count',
            'risk_score',
            'risk_level',
            'matching_status',
            'approval_status',
            'average_confidence',
            'extraction_mode',
            'is_demo_data',
            'uploaded_by_username',
            'reviewed_at',
            'created_at',
            'updated_at',
        ]

    def get_vendor_name(self, obj):
        return obj.vendor.name if obj.vendor else (obj.vendor_name_extracted or '')

    def get_open_exceptions_count(self, obj):
        if hasattr(obj, 'open_exceptions_count_ann'):
            return obj.open_exceptions_count_ann
        return obj.exceptions.filter(is_resolved=False).count()

    def get_average_confidence(self, obj):
        ext = getattr(obj, 'extraction', None)
        return ext.average_confidence if ext else None

    def get_extraction_mode(self, obj):
        ext = getattr(obj, 'extraction', None)
        return ext.extraction_mode if ext else None


class InvoiceDetailSerializer(InvoiceListSerializer):
    line_items = InvoiceLineItemSerializer(many=True, read_only=True)
    extraction = InvoiceExtractionSerializer(read_only=True)
    exceptions = InvoiceExceptionSerializer(many=True, read_only=True)
    review_history = ReviewHistorySerializer(many=True, read_only=True)
    reviewed_by_username = serializers.CharField(source='reviewed_by.username', read_only=True, default=None)
    vendor_detail = serializers.SerializerMethodField()

    class Meta(InvoiceListSerializer.Meta):
        fields = InvoiceListSerializer.Meta.fields + [
            'vendor_address_extracted',
            'vendor_email_extracted',
            'vendor_tax_id_extracted',
            'vendor_detail',
            'rejection_reason',
            'reviewer_notes',
            'manually_edited_fields',
            'reviewed_by',
            'reviewed_by_username',
            'line_items',
            'extraction',
            'exceptions',
            'review_history',
            'risk_assessment',
            'match_record',
            'approval_workflow',
        ]

    risk_assessment = serializers.SerializerMethodField()
    match_record = serializers.SerializerMethodField()
    approval_workflow = serializers.SerializerMethodField()

    def get_risk_assessment(self, obj):
        from risk_engine.serializers import RiskAssessmentSerializer
        ra = getattr(obj, 'risk_assessment', None)
        return RiskAssessmentSerializer(ra).data if ra else None

    def get_match_record(self, obj):
        from procurement.serializers import InvoiceMatchSerializer
        mr = getattr(obj, 'match_record', None)
        return InvoiceMatchSerializer(mr).data if mr else None

    def get_approval_workflow(self, obj):
        from approvals.serializers import ApprovalWorkflowSerializer
        wf = getattr(obj, 'approval_workflow', None)
        return ApprovalWorkflowSerializer(wf).data if wf else None

    def get_vendor_detail(self, obj):
        if not obj.vendor:
            return None
        return {
            'id': obj.vendor.id,
            'vendor_code': obj.vendor.vendor_code,
            'name': obj.vendor.name,
            'tax_id': obj.vendor.tax_id,
            'email': obj.vendor.email,
            'address': obj.vendor.address,
            'is_verified': obj.vendor.is_verified,
        }


class InvoiceUpdateSerializer(serializers.ModelSerializer):
    line_items = InvoiceLineItemSerializer(many=True, required=False)

    class Meta:
        model = Invoice
        fields = [
            'vendor',
            'vendor_name_extracted',
            'vendor_address_extracted',
            'vendor_email_extracted',
            'vendor_tax_id_extracted',
            'invoice_number',
            'invoice_date',
            'due_date',
            'po_number',
            'payment_terms',
            'department',
            'currency',
            'subtotal',
            'tax_amount',
            'discount_amount',
            'shipping_charges',
            'grand_total',
            'reviewer_notes',
            'line_items',
        ]

    def update(self, instance, validated_data):
        line_items_data = validated_data.pop('line_items', None)
        edited_fields = set(instance.manually_edited_fields or [])
        changes = {}

        field_alias = {
            'vendor_name_extracted': 'vendor_name',
            'vendor_address_extracted': 'vendor_address',
            'vendor_email_extracted': 'vendor_email',
            'vendor_tax_id_extracted': 'vendor_tax_id',
        }

        for attr, new_val in validated_data.items():
            old_val = getattr(instance, attr)
            if old_val != new_val:
                changes[attr] = {'from': str(old_val), 'to': str(new_val)}
                setattr(instance, attr, new_val)
                edited_fields.add(field_alias.get(attr, attr))

        # Re-link or create vendor when vendor text fields are updated without explicit vendor ID
        if 'vendor' not in validated_data and any(
            k in validated_data
            for k in ('vendor_name_extracted', 'vendor_tax_id_extracted', 'vendor_email_extracted', 'vendor_address_extracted')
        ):
            resolved = resolve_or_create_vendor(
                name=instance.vendor_name_extracted,
                tax_id=instance.vendor_tax_id_extracted,
                email=instance.vendor_email_extracted,
                address=instance.vendor_address_extracted,
            )
            if resolved:
                instance.vendor = resolved

        # If invoice was reviewed/rejected and user edits financial/header data, return it to review status
        if changes and instance.status in (Invoice.STATUS_REVIEWED, Invoice.STATUS_REJECTED):
            instance.status = Invoice.STATUS_NEEDS_REVIEW
            instance.review_status = Invoice.REVIEW_IN_REVIEW

        if line_items_data is not None:
            instance.line_items.all().delete()
            new_items = []
            for idx, item in enumerate(line_items_data, start=1):
                desc = (item.get('description') or '').strip()
                if not desc:
                    continue
                new_items.append(
                    InvoiceLineItem(
                        invoice=instance,
                        line_number=item.get('line_number') or idx,
                        description=desc,
                        quantity=item.get('quantity'),
                        unit_price=item.get('unit_price'),
                        tax_amount=item.get('tax_amount'),
                        line_total=item.get('line_total'),
                        confidence_score=item.get('confidence_score'),
                        source_evidence=item.get('source_evidence') or '',
                        is_manually_edited=True,
                    )
                )
            if new_items:
                InvoiceLineItem.objects.bulk_create(new_items)
            edited_fields.add('line_items')
            changes['line_items'] = f'Updated {len(new_items)} line item(s)'

        instance.manually_edited_fields = sorted(edited_fields)
        instance.save()

        user = self.context['request'].user
        if changes:
            ReviewHistory.objects.create(
                invoice=instance,
                actor=user,
                action=ReviewHistory.ACTION_EDITED,
                changes=changes,
                note='Employee edited extracted invoice fields.',
            )

        return instance
