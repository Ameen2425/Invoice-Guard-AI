from django.urls import path
from .views import (
    DemoSampleInvoicesView,
    InvoiceDetailView,
    InvoiceDownloadView,
    InvoiceExtractStageView,
    InvoiceListView,
    InvoicePagePreviewView,
    InvoiceReExtractView,
    InvoiceReviewActionView,
    InvoiceUploadView,
    InvoiceValidateStageView,
)

urlpatterns = [
    path('', InvoiceListView.as_view(), name='invoice-list'),
    path('upload/', InvoiceUploadView.as_view(), name='invoice-upload'),
    path('demo-samples/', DemoSampleInvoicesView.as_view(), name='invoice-demo-samples'),
    path('<int:pk>/', InvoiceDetailView.as_view(), name='invoice-detail'),
    path('<int:pk>/extract/', InvoiceExtractStageView.as_view(), name='invoice-extract'),
    path('<int:pk>/re-extract/', InvoiceReExtractView.as_view(), name='invoice-re-extract'),
    path('<int:pk>/validate/', InvoiceValidateStageView.as_view(), name='invoice-validate'),
    path('<int:pk>/review/', InvoiceReviewActionView.as_view(), name='invoice-review'),
    path('<int:pk>/download/', InvoiceDownloadView.as_view(), name='invoice-download'),
    path('<int:pk>/pages/<int:page_number>/', InvoicePagePreviewView.as_view(), name='invoice-page-preview'),
]
