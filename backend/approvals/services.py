"""Approval routing, separation-of-duties enforcement, and workflow state transitions."""
from datetime import timedelta
from decimal import Decimal
from django.db import transaction
from django.utils import timezone

from invoices.models import Invoice, ReviewHistory
from .models import ApprovalAction, ApprovalRule, ApprovalWorkflow


def ensure_default_rules():
    if not ApprovalRule.objects.exists():
        ApprovalRule.objects.bulk_create([
            ApprovalRule(
                name='AP Reviewer Sign-Off (All Invoices)',
                min_amount=Decimal('0.00'),
                required_role='reviewer',
                step_order=1,
                require_separation_of_duties=True,
            ),
            ApprovalRule(
                name='Finance Admin Escalation (>= $5,000)',
                min_amount=Decimal('5000.00'),
                required_role='admin',
                step_order=2,
                require_separation_of_duties=True,
            ),
        ])


def initialize_or_refresh_workflow(invoice: Invoice) -> ApprovalWorkflow:
    ensure_default_rules()
    amt = invoice.grand_total or Decimal('0.00')
    matching_rules = [
        r for r in ApprovalRule.objects.filter(is_active=True).order_by('step_order', 'id')
        if amt >= r.min_amount
        and (r.max_amount is None or amt <= r.max_amount)
        and (not r.department or r.department.lower() == (invoice.department or '').lower())
    ]
    steps = max(1, len({r.step_order for r in matching_rules}) if matching_rules else 1)

    wf, created = ApprovalWorkflow.objects.get_or_create(
        invoice=invoice,
        defaults={
            'total_steps': steps,
            'due_at': timezone.now() + timedelta(days=3),
        },
    )
    if not created and wf.status in (ApprovalWorkflow.STATUS_PENDING, ApprovalWorkflow.STATUS_IN_PROGRESS):
        wf.total_steps = steps
        wf.save(update_fields=['total_steps', 'updated_at'])

    if invoice.approval_status != wf.status:
        invoice.approval_status = wf.status
        invoice.save(update_fields=['approval_status', 'updated_at'])
    return wf


def process_workflow_decision(workflow: ApprovalWorkflow, actor, decision: str, comment: str = '', delegate_user=None):
    """Execute approve, reject, delegate, or comment with separation-of-duties enforcement."""
    invoice = workflow.invoice

    if decision == ApprovalAction.DECISION_APPROVED:
        # Separation of duties: uploader cannot self-approve unless system admin
        if invoice.uploaded_by_id == actor.id and actor.role != 'admin':
            raise PermissionError(
                'Separation of duties: the clerk who uploaded this invoice cannot approve it.'
            )

        with transaction.atomic():
            ApprovalAction.objects.create(
                workflow=workflow,
                step_order=workflow.current_step,
                actor=actor,
                decision=ApprovalAction.DECISION_APPROVED,
                comment=comment or 'Approved at workflow step.',
            )
            if workflow.current_step < workflow.total_steps:
                workflow.current_step += 1
                workflow.status = ApprovalWorkflow.STATUS_IN_PROGRESS
            else:
                workflow.status = ApprovalWorkflow.STATUS_APPROVED
                workflow.completed_at = timezone.now()
                invoice.status = Invoice.STATUS_REVIEWED
                invoice.review_status = Invoice.REVIEW_APPROVED_FOR_ENTRY
                invoice.reviewed_by = actor
                invoice.reviewed_at = timezone.now()
                invoice.save(update_fields=['status', 'review_status', 'reviewed_by', 'reviewed_at', 'updated_at'])

            workflow.save()
            invoice.approval_status = workflow.status
            invoice.save(update_fields=['approval_status', 'updated_at'])
            ReviewHistory.objects.create(
                invoice=invoice,
                actor=actor,
                action=ReviewHistory.ACTION_MARKED_REVIEWED,
                changes={'workflow_status': workflow.status, 'step': workflow.current_step},
                note=comment or f'Workflow step approved ({workflow.status}).',
            )

    elif decision == ApprovalAction.DECISION_REJECTED:
        if not (comment or '').strip():
            raise ValueError('A rejection comment/reason is required.')
        with transaction.atomic():
            ApprovalAction.objects.create(
                workflow=workflow,
                step_order=workflow.current_step,
                actor=actor,
                decision=ApprovalAction.DECISION_REJECTED,
                comment=comment.strip(),
            )
            workflow.status = ApprovalWorkflow.STATUS_REJECTED
            workflow.completed_at = timezone.now()
            workflow.save()
            invoice.status = Invoice.STATUS_REJECTED
            invoice.review_status = Invoice.REVIEW_REJECTED
            invoice.rejection_reason = comment.strip()
            invoice.approval_status = ApprovalWorkflow.STATUS_REJECTED
            invoice.reviewed_by = actor
            invoice.reviewed_at = timezone.now()
            invoice.save(
                update_fields=[
                    'status', 'review_status', 'rejection_reason',
                    'approval_status', 'reviewed_by', 'reviewed_at', 'updated_at',
                ]
            )
            ReviewHistory.objects.create(
                invoice=invoice,
                actor=actor,
                action=ReviewHistory.ACTION_REJECTED,
                changes={'workflow_status': workflow.status},
                note=comment.strip(),
            )

    elif decision == ApprovalAction.DECISION_DELEGATED:
        if not delegate_user:
            raise ValueError('Target user is required for delegation.')
        workflow.delegated_to = delegate_user
        workflow.save(update_fields=['delegated_to', 'updated_at'])
        ApprovalAction.objects.create(
            workflow=workflow,
            step_order=workflow.current_step,
            actor=actor,
            decision=ApprovalAction.DECISION_DELEGATED,
            comment=comment or f'Delegated to {delegate_user.username}.',
        )

    else:
        ApprovalAction.objects.create(
            workflow=workflow,
            step_order=workflow.current_step,
            actor=actor,
            decision=ApprovalAction.DECISION_COMMENT,
            comment=comment,
        )

    return workflow
