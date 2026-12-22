from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from invoices.models import Invoice
from .matching import run_invoice_matching
from .models import GoodsReceipt, InvoiceMatch, PurchaseOrder
from .serializers import GoodsReceiptSerializer, InvoiceMatchSerializer, PurchaseOrderSerializer


class PurchaseOrderListCreateView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = PurchaseOrderSerializer
    queryset = PurchaseOrder.objects.select_related('vendor').prefetch_related('line_items', 'goods_receipts').all()

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class PurchaseOrderDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = PurchaseOrderSerializer
    queryset = PurchaseOrder.objects.select_related('vendor').prefetch_related('line_items', 'goods_receipts').all()


class GoodsReceiptListCreateView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = GoodsReceiptSerializer
    queryset = GoodsReceipt.objects.select_related('purchase_order').prefetch_related('line_items__po_line_item').all()

    def perform_create(self, serializer):
        serializer.save(received_by=self.request.user)


class InvoiceMatchListView(generics.ListAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = InvoiceMatchSerializer
    queryset = InvoiceMatch.objects.select_related('invoice', 'purchase_order', 'goods_receipt').prefetch_related('exceptions').all()


class RunInvoiceMatchView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, invoice_id):
        invoice = Invoice.objects.filter(pk=invoice_id).first()
        if not invoice:
            return Response({'detail': 'Invoice not found.'}, status=status.HTTP_404_NOT_FOUND)
        po_id = request.data.get('purchase_order_id')
        po = PurchaseOrder.objects.filter(pk=po_id).first() if po_id else None
        match_obj = run_invoice_matching(invoice, purchase_order=po)
        return Response(InvoiceMatchSerializer(match_obj).data, status=status.HTTP_200_OK)
