from django.contrib.auth import get_user_model
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import ApprovalRule, ApprovalWorkflow
from .serializers import ApprovalRuleSerializer, ApprovalWorkflowSerializer
from .services import ensure_default_rules, process_workflow_decision

User = get_user_model()


class ApprovalRuleListCreateView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = ApprovalRuleSerializer

    def get_queryset(self):
        ensure_default_rules()
        return ApprovalRule.objects.all()


class ApprovalWorkflowListView(generics.ListAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = ApprovalWorkflowSerializer

    def get_queryset(self):
        qs = ApprovalWorkflow.objects.select_related(
            'invoice', 'invoice__vendor', 'delegated_to'
        ).prefetch_related('actions__actor').all()
        wf_status = self.request.query_params.get('status', '').strip()
        if wf_status:
            qs = qs.filter(status=wf_status)
        return qs


class ApprovalWorkflowActionView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        wf = ApprovalWorkflow.objects.select_related('invoice').filter(pk=pk).first()
        if not wf:
            return Response({'detail': 'Workflow not found.'}, status=status.HTTP_404_NOT_FOUND)

        decision = (request.data.get('decision') or '').strip().lower()
        comment = (request.data.get('comment') or '').strip()
        delegate_id = request.data.get('delegate_to')
        delegate_user = User.objects.filter(pk=delegate_id).first() if delegate_id else None

        try:
            wf = process_workflow_decision(
                wf,
                actor=request.user,
                decision=decision,
                comment=comment,
                delegate_user=delegate_user,
            )
        except PermissionError as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_403_FORBIDDEN)
        except ValueError as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(ApprovalWorkflowSerializer(wf).data, status=status.HTTP_200_OK)
