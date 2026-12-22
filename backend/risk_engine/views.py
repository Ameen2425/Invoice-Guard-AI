from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from invoices.models import Invoice
from .engine import evaluate_invoice_risk
from .models import RiskAssessment
from .serializers import RiskAssessmentSerializer


class RiskAssessmentListView(generics.ListAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = RiskAssessmentSerializer

    def get_queryset(self):
        qs = RiskAssessment.objects.select_related('invoice', 'invoice__vendor').prefetch_related('findings').all()
        level = self.request.query_params.get('risk_level', '').strip()
        if level:
            qs = qs.filter(risk_level=level)
        min_score = self.request.query_params.get('min_score', '').strip()
        if min_score.isdigit():
            qs = qs.filter(score__gte=int(min_score))
        return qs


class InvoiceRiskEvaluateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, invoice_id):
        invoice = Invoice.objects.filter(pk=invoice_id).first()
        if not invoice:
            return Response({'detail': 'Invoice not found.'}, status=status.HTTP_404_NOT_FOUND)
        assessment = evaluate_invoice_risk(invoice)
        return Response(RiskAssessmentSerializer(assessment).data, status=status.HTTP_200_OK)
