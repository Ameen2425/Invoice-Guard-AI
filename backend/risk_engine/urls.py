from django.urls import path
from .views import InvoiceRiskEvaluateView, RiskAssessmentListView

urlpatterns = [
    path('', RiskAssessmentListView.as_view(), name='risk-list'),
    path('evaluate/<int:invoice_id>/', InvoiceRiskEvaluateView.as_view(), name='risk-evaluate'),
]
