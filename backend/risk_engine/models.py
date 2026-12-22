"""Explainable rule-based Risk & Fraud Intelligence models."""
from django.db import models


class RiskAssessment(models.Model):
    LEVEL_LOW = 'low'
    LEVEL_MEDIUM = 'medium'
    LEVEL_HIGH = 'high'
    LEVEL_CRITICAL = 'critical'

    LEVEL_CHOICES = [
        (LEVEL_LOW, 'Low Risk'),
        (LEVEL_MEDIUM, 'Medium Risk'),
        (LEVEL_HIGH, 'High Risk'),
        (LEVEL_CRITICAL, 'Critical Risk'),
    ]

    invoice = models.OneToOneField(
        'invoices.Invoice',
        on_delete=models.CASCADE,
        related_name='risk_assessment',
    )
    score = models.PositiveSmallIntegerField(default=0, db_index=True)
    risk_level = models.CharField(max_length=16, choices=LEVEL_CHOICES, default=LEVEL_LOW, db_index=True)
    recommended_action = models.CharField(max_length=255, blank=True, default='')
    summary = models.TextField(blank=True, default='')
    methodology_note = models.CharField(
        max_length=255,
        default='Rule-based deterministic risk heuristic (0-100); not a statistical fraud probability.',
    )
    evaluated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'ig_risk_assessments'
        ordering = ['-score', '-evaluated_at']

    def __str__(self):
        return f'Risk {self.score}/100 ({self.risk_level}) for Invoice #{self.invoice_id}'


class RiskFinding(models.Model):
    SEVERITY_HIGH = 'high'
    SEVERITY_MEDIUM = 'medium'
    SEVERITY_LOW = 'low'

    SEVERITY_CHOICES = [
        (SEVERITY_HIGH, 'High'),
        (SEVERITY_MEDIUM, 'Medium'),
        (SEVERITY_LOW, 'Low'),
    ]

    assessment = models.ForeignKey(
        RiskAssessment,
        on_delete=models.CASCADE,
        related_name='findings',
    )
    rule_code = models.CharField(max_length=64, db_index=True)
    title = models.CharField(max_length=160)
    explanation = models.TextField()
    expected_value = models.CharField(max_length=255, blank=True, default='')
    actual_value = models.CharField(max_length=255, blank=True, default='')
    points = models.PositiveSmallIntegerField(default=0)
    severity = models.CharField(max_length=16, choices=SEVERITY_CHOICES, default=SEVERITY_MEDIUM)
    suggested_action = models.CharField(max_length=255, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'ig_risk_findings'
        ordering = ['-points', 'id']

    def __str__(self):
        return f'{self.rule_code} (+{self.points})'
