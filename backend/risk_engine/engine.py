"""Deterministic, explainable 0-100 risk scoring engine."""
from decimal import Decimal
from django.db.models import Avg

from invoices.models import Invoice
from validation.models import InvoiceException
from .models import RiskAssessment, RiskFinding


def evaluate_invoice_risk(invoice: Invoice) -> RiskAssessment:
    """
    Compute an explainable 0-100 rule-based risk score from validation exceptions,
    vendor verification/history anomalies, amount outliers, and scan/payment signals.
    """
    assessment, _ = RiskAssessment.objects.get_or_create(invoice=invoice)
    assessment.findings.all().delete()

    findings = []
    score = 0

    def add_rule(
        rule_code: str,
        title: str,
        explanation: str,
        points: int,
        severity: str,
        expected_value: str = '',
        actual_value: str = '',
        suggested_action: str = '',
    ):
        nonlocal score
        score += points
        findings.append(
            RiskFinding(
                assessment=assessment,
                rule_code=rule_code,
                title=title,
                explanation=explanation,
                expected_value=expected_value,
                actual_value=actual_value,
                points=points,
                severity=severity,
                suggested_action=suggested_action,
            )
        )

    open_excs = list(invoice.exceptions.filter(is_resolved=False))

    # 1. Duplicate / SHA-256 checksum match
    dup_excs = [e for e in open_excs if e.exception_type == InvoiceException.TYPE_DUPLICATE]
    if dup_excs:
        add_rule(
            rule_code='DUPLICATE_INVOICE_SIGNAL',
            title='Duplicate Invoice / Checksum Match',
            explanation=dup_excs[0].reason,
            points=45,
            severity=RiskFinding.SEVERITY_HIGH,
            expected_value='Unique supplier invoice submission',
            actual_value=invoice.invoice_number or invoice.original_filename,
            suggested_action='Compare against matched invoice and reject if duplicate billing.',
        )

    # 2. Financial arithmetic mismatch
    math_excs = [e for e in open_excs if e.exception_type == InvoiceException.TYPE_INCORRECT_TOTAL]
    if math_excs:
        add_rule(
            rule_code='FINANCIAL_MATH_MISMATCH',
            title='Invoice Total Variance',
            explanation=math_excs[0].reason,
            points=30,
            severity=RiskFinding.SEVERITY_HIGH,
            expected_value=str((math_excs[0].details or {}).get('expected_total', 'Consistent total')),
            actual_value=str(invoice.grand_total or 'Unknown'),
            suggested_action='Verify line items, tax, and grand total before any approval.',
        )

    # 3. Missing required fields
    missing_excs = [e for e in open_excs if e.exception_type == InvoiceException.TYPE_MISSING]
    if missing_excs:
        fields_str = ', '.join(sorted({e.field_name for e in missing_excs if e.field_name}))
        add_rule(
            rule_code='MISSING_REQUIRED_FIELDS',
            title='Incomplete Mandatory Invoice Metadata',
            explanation=f'{len(missing_excs)} required field(s) missing: {fields_str}.',
            points=min(20, 8 * len(missing_excs)),
            severity=RiskFinding.SEVERITY_MEDIUM,
            expected_value='Vendor, Invoice #, Invoice Date, Due Date, Grand Total',
            actual_value=f'Missing: {fields_str}',
            suggested_action='Enter missing fields from original document or request corrected invoice.',
        )

    # 4. Date anomalies
    date_excs = [e for e in open_excs if e.exception_type == InvoiceException.TYPE_INVALID_DATES]
    if date_excs:
        add_rule(
            rule_code='DATE_ANOMALY',
            title='Inconsistent or Stale Invoice Dates',
            explanation=date_excs[0].reason,
            points=15,
            severity=RiskFinding.SEVERITY_MEDIUM,
            expected_value='Due Date >= Invoice Date within policy window',
            actual_value=f'Invoice {invoice.invoice_date} / Due {invoice.due_date}',
            suggested_action='Confirm issue and due dates with supplier.',
        )

    # 5. Low extraction confidence / blurry scan
    conf_excs = [e for e in open_excs if e.exception_type == InvoiceException.TYPE_LOW_CONFIDENCE]
    if conf_excs:
        add_rule(
            rule_code='LOW_EXTRACTION_CERTAINTY',
            title='Low OCR Confidence or Blurry Scan',
            explanation=conf_excs[0].reason,
            points=12,
            severity=RiskFinding.SEVERITY_MEDIUM,
            expected_value='Sharp scan (>=35/100) and >=75% field confidence',
            actual_value=f'{len(conf_excs)} low-certainty indicator(s)',
            suggested_action='Perform side-by-side manual verification against original image.',
        )

    # 6. Unusual amount compared to vendor historical mean
    if invoice.vendor_id and invoice.grand_total is not None:
        hist = Invoice.objects.filter(
            vendor_id=invoice.vendor_id,
            grand_total__isnull=False,
        ).exclude(pk=invoice.pk)
        if hist.count() >= 2:
            avg_amt = hist.aggregate(avg=Avg('grand_total'))['avg']
            if avg_amt and Decimal(str(avg_amt)) > Decimal('0.00'):
                ratio = invoice.grand_total / Decimal(str(avg_amt))
                if ratio >= Decimal('2.50'):
                    add_rule(
                        rule_code='AMOUNT_OUTLIER_VS_VENDOR_AVG',
                        title='Unusual Invoice Amount vs. Vendor History',
                        explanation=(
                            f'Invoice amount ({invoice.currency} {invoice.grand_total:.2f}) is '
                            f'{ratio:.1f}x higher than this vendor\'s historical average '
                            f'({invoice.currency} {Decimal(str(avg_amt)):.2f}).'
                        ),
                        points=20,
                        severity=RiskFinding.SEVERITY_MEDIUM,
                        expected_value=f'~{invoice.currency} {Decimal(str(avg_amt)):.2f} historical avg',
                        actual_value=f'{invoice.currency} {invoice.grand_total:.2f}',
                        suggested_action='Confirm scope and PO authorization for elevated amount.',
                    )

    # 7. Unverified supplier check
    if invoice.vendor and not invoice.vendor.is_verified:
        add_rule(
            rule_code='UNVERIFIED_VENDOR',
            title='Unverified Supplier Profile',
            explanation=f'Supplier "{invoice.vendor.name}" has not been verified in the municipal vendor master.',
            points=10,
            severity=RiskFinding.SEVERITY_LOW,
            expected_value='Verified vendor master record',
            actual_value='Unverified / Auto-matched supplier',
            suggested_action='Verify supplier Tax ID and payment details before approval.',
        )

    capped_score = min(100, score)
    if capped_score >= 70:
        level = RiskAssessment.LEVEL_CRITICAL
        rec = 'Hold payment entry; escalate for Senior Finance & Duplicate Audit.'
    elif capped_score >= 45:
        level = RiskAssessment.LEVEL_HIGH
        rec = 'Mandatory manager review and side-by-side document verification required.'
    elif capped_score >= 20:
        level = RiskAssessment.LEVEL_MEDIUM
        rec = 'Resolve flagged validation findings before approving for AP entry.'
    else:
        level = RiskAssessment.LEVEL_LOW
        rec = 'Standard human review sign-off.'

    if findings:
        RiskFinding.objects.bulk_create(findings)

    assessment.score = capped_score
    assessment.risk_level = level
    assessment.recommended_action = rec
    assessment.summary = (
        f'Rule-based risk score {capped_score}/100 ({level.upper()}) across {len(findings)} contributing rule(s).'
    )
    assessment.save()

    # Keep fast denormalized columns on Invoice synchronized
    if invoice.risk_score != capped_score or invoice.risk_level != level:
        invoice.risk_score = capped_score
        invoice.risk_level = level
        invoice.save(update_fields=['risk_score', 'risk_level', 'updated_at'])

    return assessment
