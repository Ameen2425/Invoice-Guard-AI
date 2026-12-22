"""Configurable Approval Rules, Multi-Step Workflows, and Audit Actions."""
from decimal import Decimal
from django.conf import settings
from django.db import models


class ApprovalRule(models.Model):
    ROLE_REVIEWER = 'reviewer'
    ROLE_ADMIN = 'admin'

    name = models.CharField(max_length=120)
    min_amount = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    max_amount = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    department = models.CharField(max_length=120, blank=True, default='')
    required_role = models.CharField(max_length=32, default=ROLE_REVIEWER)
    step_order = models.PositiveSmallIntegerField(default=1)
    require_separation_of_duties = models.BooleanField(default=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'ig_approval_rules'
        ordering = ['step_order', 'min_amount', 'id']

    def __str__(self):
        return f'Step {self.step_order}: {self.name}'


class ApprovalWorkflow(models.Model):
    STATUS_PENDING = 'pending'
    STATUS_IN_PROGRESS = 'in_progress'
    STATUS_APPROVED = 'approved'
    STATUS_REJECTED = 'rejected'

    STATUS_CHOICES = [
        (STATUS_PENDING, 'Pending Approval'),
        (STATUS_IN_PROGRESS, 'In Progress'),
        (STATUS_APPROVED, 'Approved for Payment Entry'),
        (STATUS_REJECTED, 'Rejected'),
    ]

    invoice = models.OneToOneField('invoices.Invoice', on_delete=models.CASCADE, related_name='approval_workflow')
    status = models.CharField(max_length=24, choices=STATUS_CHOICES, default=STATUS_PENDING, db_index=True)
    current_step = models.PositiveSmallIntegerField(default=1)
    total_steps = models.PositiveSmallIntegerField(default=1)
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='assigned_workflows',
    )
    delegated_to = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='delegated_workflows',
    )
    due_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'ig_approval_workflows'
        ordering = ['-updated_at']


class ApprovalAction(models.Model):
    DECISION_APPROVED = 'approved'
    DECISION_REJECTED = 'rejected'
    DECISION_DELEGATED = 'delegated'
    DECISION_ESCALATED = 'escalated'
    DECISION_COMMENT = 'comment'

    DECISION_CHOICES = [
        (DECISION_APPROVED, 'Approved'),
        (DECISION_REJECTED, 'Rejected'),
        (DECISION_DELEGATED, 'Delegated'),
        (DECISION_ESCALATED, 'Escalated'),
        (DECISION_COMMENT, 'Comment'),
    ]

    workflow = models.ForeignKey(ApprovalWorkflow, on_delete=models.CASCADE, related_name='actions')
    step_order = models.PositiveSmallIntegerField(default=1)
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
    )
    decision = models.CharField(max_length=24, choices=DECISION_CHOICES)
    comment = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'ig_approval_actions'
        ordering = ['-created_at', '-id']
