from rest_framework import serializers
from .models import (
    GoodsReceipt,
    GoodsReceiptLineItem,
    InvoiceMatch,
    InvoiceMatchException,
    PurchaseOrder,
    PurchaseOrderLineItem,
)


class PurchaseOrderLineItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = PurchaseOrderLineItem
        fields = ['id', 'line_number', 'description', 'quantity', 'unit_price', 'line_total']
        read_only_fields = ['id', 'line_total']


class PurchaseOrderSerializer(serializers.ModelSerializer):
    line_items = PurchaseOrderLineItemSerializer(many=True)
    vendor_name = serializers.CharField(source='vendor.name', read_only=True)
    grn_count = serializers.IntegerField(source='goods_receipts.count', read_only=True)

    class Meta:
        model = PurchaseOrder
        fields = [
            'id',
            'po_number',
            'vendor',
            'vendor_name',
            'department',
            'currency',
            'order_date',
            'expected_delivery_date',
            'status',
            'total_amount',
            'notes',
            'grn_count',
            'line_items',
            'created_at',
        ]
        read_only_fields = ['id', 'total_amount', 'created_at']

    def create(self, validated_data):
        items_data = validated_data.pop('line_items', [])
        po = PurchaseOrder.objects.create(**validated_data)
        for idx, item in enumerate(items_data, start=1):
            PurchaseOrderLineItem.objects.create(
                purchase_order=po,
                line_number=item.get('line_number') or idx,
                description=item['description'],
                quantity=item['quantity'],
                unit_price=item['unit_price'],
            )
        po.recalculate_total()
        return po


class GoodsReceiptLineItemSerializer(serializers.ModelSerializer):
    po_line_description = serializers.CharField(source='po_line_item.description', read_only=True)

    class Meta:
        model = GoodsReceiptLineItem
        fields = ['id', 'po_line_item', 'po_line_description', 'quantity_received']


class GoodsReceiptSerializer(serializers.ModelSerializer):
    line_items = GoodsReceiptLineItemSerializer(many=True)
    po_number = serializers.CharField(source='purchase_order.po_number', read_only=True)

    class Meta:
        model = GoodsReceipt
        fields = ['id', 'grn_number', 'purchase_order', 'po_number', 'received_date', 'notes', 'line_items', 'created_at']
        read_only_fields = ['id', 'created_at']

    def create(self, validated_data):
        items_data = validated_data.pop('line_items', [])
        grn = GoodsReceipt.objects.create(**validated_data)
        for item in items_data:
            GoodsReceiptLineItem.objects.create(goods_receipt=grn, **item)
        po = grn.purchase_order
        po.status = PurchaseOrder.STATUS_RECEIVED
        po.save(update_fields=['status', 'updated_at'])
        return grn


class InvoiceMatchExceptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = InvoiceMatchException
        fields = ['id', 'exception_type', 'expected_value', 'actual_value', 'reason', 'is_resolved', 'created_at']


class InvoiceMatchSerializer(serializers.ModelSerializer):
    exceptions = InvoiceMatchExceptionSerializer(many=True, read_only=True)
    invoice_number = serializers.CharField(source='invoice.invoice_number', read_only=True)
    po_number = serializers.CharField(source='purchase_order.po_number', read_only=True, default=None)
    grn_number = serializers.CharField(source='goods_receipt.grn_number', read_only=True, default=None)

    class Meta:
        model = InvoiceMatch
        fields = [
            'id',
            'invoice',
            'invoice_number',
            'purchase_order',
            'po_number',
            'goods_receipt',
            'grn_number',
            'match_type',
            'match_status',
            'price_variance',
            'quantity_variance',
            'comparison_summary',
            'notes',
            'matched_at',
            'exceptions',
        ]
