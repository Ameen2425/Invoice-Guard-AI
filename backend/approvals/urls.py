from django.urls import path
from .views import ApprovalRuleListCreateView, ApprovalWorkflowActionView, ApprovalWorkflowListView

urlpatterns = [
    path('rules/', ApprovalRuleListCreateView.as_view(), name='approval-rules'),
    path('workflows/', ApprovalWorkflowListView.as_view(), name='approval-workflows'),
    path('workflows/<int:pk>/action/', ApprovalWorkflowActionView.as_view(), name='approval-workflow-action'),
]
