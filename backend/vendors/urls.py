from django.urls import path
from .views import VendorDetailView, VendorInvoicesView, VendorListCreateView

urlpatterns = [
    path('', VendorListCreateView.as_view(), name='vendor-list-create'),
    path('<int:pk>/', VendorDetailView.as_view(), name='vendor-detail'),
    path('<int:pk>/invoices/', VendorInvoicesView.as_view(), name='vendor-invoices'),
]
