from django.urls import path
from .views import (
    GoodsReceiptListCreateView,
    InvoiceMatchListView,
    PurchaseOrderDetailView,
    PurchaseOrderListCreateView,
    RunInvoiceMatchView,
)

urlpatterns = [
    path('purchase-orders/', PurchaseOrderListCreateView.as_view(), name='po-list-create'),
    path('purchase-orders/<int:pk>/', PurchaseOrderDetailView.as_view(), name='po-detail'),
    path('goods-receipts/', GoodsReceiptListCreateView.as_view(), name='grn-list-create'),
    path('matches/', InvoiceMatchListView.as_view(), name='match-list'),
    path('matches/run/<int:invoice_id>/', RunInvoiceMatchView.as_view(), name='match-run'),
]
