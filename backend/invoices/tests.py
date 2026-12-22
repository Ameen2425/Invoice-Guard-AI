"""Comprehensive end-to-end automated tests for InvoiceGuard AI backend."""
from datetime import date, timedelta
from decimal import Decimal
import io

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from invoices.fixtures_generator import build_blurry_scanned_png_bytes, build_pdf_invoice_bytes
from invoices.models import Invoice, ReviewHistory
from validation.models import InvoiceException, ValidationConfig
from vendors.models import Vendor

User = get_user_model()


class InvoiceGuardAPITestSuite(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username='clerk_jane',
            email='jane@citycouncil.gov',
            password='StrongPassword!2026',
            first_name='Jane',
            last_name='Miller',
            role=User.ROLE_CLERK,
        )
        self.reviewer = User.objects.create_user(
            username='reviewer_alex',
            email='alex@citycouncil.gov',
            password='StrongPassword!2026',
            first_name='Alex',
            last_name='Chen',
            role=User.ROLE_REVIEWER,
        )
        ValidationConfig.get_active()
        self.client.force_authenticate(user=self.user)
        self.issue_date = (date.today() - timedelta(days=10)).isoformat()
        self.due_date = (date.today() + timedelta(days=20)).isoformat()

    def _upload(self, filename, raw_bytes, content_type='application/pdf', defer=False):
        uploaded = SimpleUploadedFile(filename, raw_bytes, content_type=content_type)
        data = {'file': uploaded}
        if defer:
            data['defer_process'] = 'true'
        return self.client.post(reverse('invoice-upload'), data, format='multipart')

    def test_authentication_and_document_security(self):
        # Create one invoice while authenticated
        pdf = build_pdf_invoice_bytes(
            vendor_name='Secure Test Supply Co.',
            vendor_address='10 Main St',
            vendor_email='ar@securetest.example',
            vendor_tax_id='TAX-112233',
            invoice_number='SEC-100',
            invoice_date=self.issue_date,
            due_date=self.due_date,
            po_number='PO-1',
            line_items=[('Audit Paper', 2, 50.00, 100.00)],
            subtotal=100.00,
            tax_amount=8.00,
            shipping=0.00,
            discount=0.00,
            grand_total=108.00,
        )
        resp = self._upload('secure_invoice.pdf', pdf)
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        inv_id = resp.data['id']

        # Drop authentication and verify strict 401 on API, download, and page preview
        self.client.force_authenticate(user=None)
        self.assertEqual(self.client.get(reverse('invoice-list')).status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.get(reverse('invoice-download', args=[inv_id])).status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.get(reverse('invoice-page-preview', args=[inv_id, 1])).status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.get(reverse('analytics-dashboard')).status_code, status.HTTP_401_UNAUTHORIZED)

        # Verify JWT login + profile + logout blacklist flow
        login_resp = self.client.post(
            reverse('auth-login'),
            {'username': 'clerk_jane', 'password': 'StrongPassword!2026'},
            format='json',
        )
        self.assertEqual(login_resp.status_code, status.HTTP_200_OK)
        self.assertIn('access', login_resp.data)
        self.assertIn('refresh', login_resp.data)
        access = login_resp.data['access']
        refresh = login_resp.data['refresh']

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access}')
        me_resp = self.client.get(reverse('auth-me'))
        self.assertEqual(me_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(me_resp.data['username'], 'clerk_jane')

        dl_resp = self.client.get(reverse('invoice-download', args=[inv_id]))
        self.assertEqual(dl_resp.status_code, status.HTTP_200_OK)

        logout_resp = self.client.post(reverse('auth-logout'), {'refresh': refresh}, format='json')
        self.assertEqual(logout_resp.status_code, status.HTTP_200_OK)

    def test_file_upload_validation(self):
        # 1. Invalid extension
        bad_ext = SimpleUploadedFile('malware.exe', b'MZ\x90\x00', content_type='application/octet-stream')
        r1 = self.client.post(reverse('invoice-upload'), {'file': bad_ext}, format='multipart')
        self.assertEqual(r1.status_code, status.HTTP_400_BAD_REQUEST)

        # 2. Spoofed PDF extension with non-PDF magic bytes
        spoofed_pdf = SimpleUploadedFile('fake.pdf', b'Not actually a pdf file', content_type='application/pdf')
        r2 = self.client.post(reverse('invoice-upload'), {'file': spoofed_pdf}, format='multipart')
        self.assertEqual(r2.status_code, status.HTTP_400_BAD_REQUEST)

        # 3. Empty file
        empty_png = SimpleUploadedFile('empty.png', b'', content_type='image/png')
        r3 = self.client.post(reverse('invoice-upload'), {'file': empty_png}, format='multipart')
        self.assertEqual(r3.status_code, status.HTTP_400_BAD_REQUEST)

    def test_scenario_1_normal_invoice(self):
        pdf = build_pdf_invoice_bytes(
            vendor_name='Metro Civil Engineering Ltd.',
            vendor_address='420 Municipal Parkway',
            vendor_email='ar@metrocivil.example',
            vendor_tax_id='TAX-9045122',
            invoice_number='MCE-2026-1001',
            invoice_date=self.issue_date,
            due_date=self.due_date,
            po_number='PO-2026-11',
            line_items=[
                ('Roadway Asphalt Patching', 10, 450.00, 4500.00),
                ('Traffic Cone Rental', 5, 120.00, 600.00),
            ],
            subtotal=5100.00,
            tax_amount=408.00,
            shipping=50.00,
            discount=100.00,
            grand_total=5458.00,
        )
        resp = self._upload('normal_invoice.pdf', pdf)
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        data = resp.data
        self.assertEqual(data['status'], Invoice.STATUS_READY_FOR_REVIEW)
        self.assertEqual(data['invoice_number'], 'MCE-2026-1001')
        self.assertEqual(Decimal(data['grand_total']), Decimal('5458.00'))
        self.assertEqual(len(data['exceptions']), 0)
        self.assertEqual(len(data['line_items']), 2)
        self.assertEqual(data['extraction']['extraction_mode'], 'local_ocr')

    def test_scenario_2_missing_information_invoice(self):
        pdf = build_pdf_invoice_bytes(
            vendor_name='Apex Municipal Water Co.',
            vendor_address='88 Reservoir Rd',
            vendor_email='billing@apexwater.example',
            vendor_tax_id='TAX-3319844',
            invoice_number='',
            invoice_date=self.issue_date,
            due_date='',
            po_number='',
            line_items=[('Valve Inspection', 4, 250.00, 1000.00)],
            subtotal=1000.00,
            tax_amount=80.00,
            shipping=0.00,
            discount=0.00,
            grand_total=1080.00,
            omit_fields={'invoice_number', 'due_date'},
        )
        resp = self._upload('missing_info.pdf', pdf)
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        data = resp.data
        self.assertEqual(data['status'], Invoice.STATUS_NEEDS_REVIEW)
        self.assertEqual(data['invoice_number'], '')
        self.assertIsNone(data['due_date'])
        missing_fields = {
            e['field_name']
            for e in data['exceptions']
            if e['exception_type'] == InvoiceException.TYPE_MISSING
        }
        self.assertIn('invoice_number', missing_fields)
        self.assertIn('due_date', missing_fields)

    def test_scenario_3_blurry_scanned_invoice(self):
        png = build_blurry_scanned_png_bytes(
            vendor_name='Nordic Streetlight Systems Inc.',
            invoice_number='NSS-8821',
            invoice_date=self.issue_date,
            due_date=self.due_date,
            subtotal=1300.00,
            tax_amount=104.00,
            grand_total=1404.00,
            blur_radius=4.0,
        )
        resp = self._upload('blurry_scan.png', png, content_type='image/png')
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        data = resp.data
        self.assertTrue(data['extraction']['is_blurry'])
        self.assertLess(data['extraction']['image_quality_score'], 35.0)
        self.assertIn(data['status'], [Invoice.STATUS_NEEDS_REVIEW, Invoice.STATUS_READY_FOR_REVIEW])
        low_conf_excs = [
            e for e in data['exceptions']
            if e['exception_type'] == InvoiceException.TYPE_LOW_CONFIDENCE
        ]
        self.assertGreaterEqual(len(low_conf_excs), 1)

    def test_scenario_4_duplicate_detection_normalized_vendor_and_not_number_alone(self):
        # First invoice from Metro Civil Engineering Ltd.
        pdf1 = build_pdf_invoice_bytes(
            vendor_name='Metro Civil Engineering Ltd.',
            vendor_address='420 Municipal Parkway',
            vendor_email='ar@metrocivil.example',
            vendor_tax_id='TAX-9045122',
            invoice_number='INV-5001',
            invoice_date=self.issue_date,
            due_date=self.due_date,
            po_number='PO-50',
            line_items=[('Bridge Inspection', 1, 2000.00, 2000.00)],
            subtotal=2000.00,
            tax_amount=160.00,
            shipping=0.00,
            discount=0.00,
            grand_total=2160.00,
        )
        r1 = self._upload('inv1.pdf', pdf1)
        self.assertEqual(r1.status_code, status.HTTP_201_CREATED)
        first_id = r1.data['id']

        # Different vendor with the SAME invoice number INV-5001 & same amount MUST NOT flag duplicate
        pdf_diff_vendor = build_pdf_invoice_bytes(
            vendor_name='Harbor Electrical Services Corp.',
            vendor_address='99 Dock Road',
            vendor_email='ar@harborelec.example',
            vendor_tax_id='TAX-7778889',
            invoice_number='INV-5001',
            invoice_date=self.issue_date,
            due_date=self.due_date,
            po_number='PO-51',
            line_items=[('Substation Check', 1, 2000.00, 2000.00)],
            subtotal=2000.00,
            tax_amount=160.00,
            shipping=0.00,
            discount=0.00,
            grand_total=2160.00,
        )
        r_diff = self._upload('diff_vendor_same_num.pdf', pdf_diff_vendor)
        self.assertEqual(r_diff.status_code, status.HTTP_201_CREATED)
        self.assertEqual(r_diff.data['status'], Invoice.STATUS_READY_FOR_REVIEW)

        # Same vendor normalized ("Metro Civil Engineering Limited") + same INV-5001 + same total MUST flag duplicate
        pdf_dup = build_pdf_invoice_bytes(
            vendor_name='Metro Civil Engineering Limited',
            vendor_address='420 Municipal Parkway',
            vendor_email='ar@metrocivil.example',
            vendor_tax_id='TAX-9045122',
            invoice_number='INV-5001',
            invoice_date=self.issue_date,
            due_date=self.due_date,
            po_number='PO-50',
            line_items=[('Bridge Inspection', 1, 2000.00, 2000.00)],
            subtotal=2000.00,
            tax_amount=160.00,
            shipping=0.00,
            discount=0.00,
            grand_total=2160.00,
        )
        r_dup = self._upload('dup_inv.pdf', pdf_dup)
        self.assertEqual(r_dup.status_code, status.HTTP_201_CREATED)
        self.assertEqual(r_dup.data['status'], Invoice.STATUS_POSSIBLE_DUPLICATE)
        dup_excs = [
            e for e in r_dup.data['exceptions']
            if e['exception_type'] == InvoiceException.TYPE_DUPLICATE
        ]
        self.assertEqual(len(dup_excs), 1)
        self.assertEqual(dup_excs[0]['related_invoice'], first_id)

    def test_scenario_5_incorrect_total_even_with_high_confidence(self):
        pdf = build_pdf_invoice_bytes(
            vendor_name='GreenParks Landscaping Corp.',
            vendor_address='15 Botanical Ave',
            vendor_email='invoices@greenparks.example',
            vendor_tax_id='TAX-6620115',
            invoice_number='GP-2026-309',
            invoice_date=self.issue_date,
            due_date=self.due_date,
            po_number='PO-905',
            line_items=[('Park Turf Maintenance', 8, 300.00, 2400.00)],
            subtotal=2400.00,
            tax_amount=192.00,
            shipping=0.00,
            discount=0.00,
            grand_total=2892.00,  # Should be 2592.00 ($300 error)
        )
        resp = self._upload('incorrect_total.pdf', pdf)
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        data = resp.data
        self.assertGreater(data['extraction']['average_confidence'], 0.90)
        self.assertEqual(data['status'], Invoice.STATUS_NEEDS_REVIEW)
        math_excs = [
            e for e in data['exceptions']
            if e['exception_type'] == InvoiceException.TYPE_INCORRECT_TOTAL
        ]
        self.assertGreaterEqual(len(math_excs), 1)

        # Human edits grand_total to 2592.00 -> re-validation clears mismatch!
        patch_resp = self.client.patch(
            reverse('invoice-detail', args=[data['id']]),
            {'grand_total': '2592.00'},
            format='json',
        )
        self.assertEqual(patch_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_resp.data['status'], Invoice.STATUS_READY_FOR_REVIEW)
        self.assertIn('grand_total', patch_resp.data['manually_edited_fields'])

        # Reject without reason -> 400; approve -> reviewed
        bad_reject = self.client.post(
            reverse('invoice-review', args=[data['id']]),
            {'action': 'reject', 'reason': ''},
            format='json',
        )
        self.assertEqual(bad_reject.status_code, status.HTTP_400_BAD_REQUEST)

        approve = self.client.post(
            reverse('invoice-review', args=[data['id']]),
            {'action': 'approve', 'note': 'Total verified against PO-905'},
            format='json',
        )
        self.assertEqual(approve.status_code, status.HTTP_200_OK)
        self.assertEqual(approve.data['status'], Invoice.STATUS_REVIEWED)
        self.assertEqual(approve.data['review_status'], Invoice.REVIEW_APPROVED_FOR_ENTRY)

    def test_date_validation_and_staged_pipeline(self):
        # Due date earlier than invoice date
        bad_due = (date.today() - timedelta(days=25)).isoformat()
        pdf = build_pdf_invoice_bytes(
            vendor_name='Civic Fleet Garage LLC',
            vendor_address='22 Motor Pool Way',
            vendor_email='fleet@civicgarage.example',
            vendor_tax_id='TAX-5544332',
            invoice_number='CFG-440',
            invoice_date=self.issue_date,
            due_date=bad_due,
            po_number='PO-77',
            line_items=[('Brake Service', 1, 500.00, 500.00)],
            subtotal=500.00,
            tax_amount=40.00,
            shipping=0.00,
            discount=0.00,
            grand_total=540.00,
        )
        # Test staged upload -> extract -> validate endpoints
        up = self._upload('staged_bad_date.pdf', pdf, defer=True)
        self.assertEqual(up.status_code, status.HTTP_201_CREATED)
        inv_id = up.data['id']
        self.assertEqual(up.data['status'], Invoice.STATUS_READING)

        ext = self.client.post(reverse('invoice-extract', args=[inv_id]))
        self.assertEqual(ext.status_code, status.HTTP_200_OK)
        self.assertEqual(ext.data['status'], Invoice.STATUS_VALIDATING)

        val = self.client.post(reverse('invoice-validate', args=[inv_id]))
        self.assertEqual(val.status_code, status.HTTP_200_OK)
        self.assertEqual(val.data['status'], Invoice.STATUS_NEEDS_REVIEW)
        date_excs = [
            e for e in val.data['exceptions']
            if e['exception_type'] == InvoiceException.TYPE_INVALID_DATES
        ]
        self.assertEqual(len(date_excs), 1)

    def test_jpg_upload_vendors_exceptions_dashboard_and_analytics(self):
        from PIL import Image, ImageDraw, ImageFont
        # Build crisp JPG invoice image
        img = Image.new('RGB', (1200, 1500), color=(255, 255, 255))
        draw = ImageDraw.Draw(img)
        try:
            f = ImageFont.truetype('arial.ttf', 26)
        except Exception:
            f = ImageFont.load_default()
        draw.text((80, 80), 'Summit Roadworks LLC', fill=(20, 20, 20), font=f)
        draw.text((80, 130), 'Tax ID: EIN-77-881122', fill=(50, 50, 50), font=f)
        draw.text((760, 80), 'Invoice #: SR-2026-99', fill=(20, 20, 20), font=f)
        draw.text((760, 130), f'Invoice Date: {self.issue_date}', fill=(40, 40, 40), font=f)
        draw.text((760, 175), f'Due Date: {self.due_date}', fill=(40, 40, 40), font=f)
        draw.text((700, 500), 'Subtotal: $1,000.00', fill=(20, 20, 20), font=f)
        draw.text((700, 545), 'Sales Tax: $80.00', fill=(20, 20, 20), font=f)
        draw.text((700, 595), 'Grand Total: $1,080.00', fill=(20, 20, 20), font=f)
        buf = io.BytesIO()
        img.save(buf, format='JPEG', quality=92)

        resp = self._upload('summit_roadworks.jpg', buf.getvalue(), content_type='image/jpeg')
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data['file_mime_type'], 'image/jpeg')
        self.assertFalse(resp.data['extraction']['is_blurry'])
        self.assertEqual(Decimal(resp.data['grand_total']), Decimal('1080.00'))

        # Verify Vendors, Exceptions, Dashboard, Analytics & Validation Config endpoints
        v_resp = self.client.get(reverse('vendor-list-create'))
        self.assertEqual(v_resp.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(v_resp.data['count'], 1)

        d_resp = self.client.get(reverse('analytics-dashboard'))
        self.assertEqual(d_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(d_resp.data['kpis']['total_invoices'], 1)

        a_resp = self.client.get(reverse('analytics-overview'))
        self.assertEqual(a_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(a_resp.data['summary']['total_invoices'], 1)

        c_resp = self.client.get(reverse('validation-config'))
        self.assertEqual(c_resp.status_code, status.HTTP_200_OK)
        self.assertIn('config', c_resp.data)
        self.assertIn('extraction_provider', c_resp.data)


class ExtractionRegressionTestSuite(APITestCase):
    """Regression suite for layout-aware extraction, spatial pairing, and confidence calibration."""

    def _build_city_council_test_invoice_01_pdf(self) -> bytes:
        from reportlab.lib.pagesizes import letter
        from reportlab.pdfgen import canvas

        buf = io.BytesIO()
        c = canvas.Canvas(buf, pagesize=letter)
        w, h = letter

        # Document heading banner at top (must NOT be extracted as Vendor Name)
        c.setFont('Helvetica-Bold', 16)
        c.drawCentredString(w / 2.0, h - 45, 'CITY COUNCIL SUPPLIER INVOICE')

        # Supplier Block (left)
        c.setFont('Helvetica-Bold', 12)
        c.drawString(50, h - 85, 'ABC Office Supplies Ltd.')
        c.setFont('Helvetica', 9.5)
        c.drawString(50, h - 102, '142 Station Road, Business Park')
        c.drawString(50, h - 117, 'accounts@abcoffice.example')
        c.drawString(50, h - 132, 'Tax ID: VAT-88291044')

        # Invoice Metadata Block (right, with Invoice Number, Dates, PO)
        c.setFont('Helvetica', 10)
        c.drawString(340, h - 85, 'Invoice Number:')
        c.drawRightString(w - 50, h - 85, 'INV-2026-001')
        c.drawString(340, h - 102, 'Invoice Date:')
        c.drawRightString(w - 50, h - 102, '15/12/2026')
        c.drawString(340, h - 119, 'Due Date:')
        c.drawRightString(w - 50, h - 119, '14/01/2027')
        c.drawString(340, h - 136, 'Purchase Order:')
        c.drawRightString(w - 50, h - 136, 'PO-2026-105')

        # Buyer Block (must NOT be extracted as Vendor)
        c.setFont('Helvetica-Bold', 10)
        c.drawString(50, h - 175, 'Bill To:')
        c.setFont('Helvetica', 9.5)
        c.drawString(50, h - 190, 'City Council Accounts Payable')
        c.drawString(50, h - 205, '100 Civic Center Plaza')

        # Line items & totals
        c.drawString(50, h - 250, 'Description')
        c.drawRightString(360, h - 250, 'Qty')
        c.drawRightString(450, h - 250, 'Unit Price')
        c.drawRightString(w - 50, h - 250, 'Amount')
        c.drawString(50, h - 270, 'A4 Copy Paper Cartons')
        c.drawRightString(360, h - 270, '20')
        c.drawRightString(450, h - 270, '$35.00')
        c.drawRightString(w - 50, h - 270, '$700.00')

        c.drawString(350, h - 320, 'Subtotal:')
        c.drawRightString(w - 50, h - 320, '$700.00')
        c.drawString(350, h - 338, 'Sales Tax:')
        c.drawRightString(w - 50, h - 338, '$56.00')
        c.setFont('Helvetica-Bold', 11)
        c.drawString(350, h - 360, 'Grand Total:')
        c.drawRightString(w - 50, h - 360, '$756.00')
        c.save()
        return buf.getvalue()

    def test_regression_city_council_test_invoice_01(self):
        """Exact regression fixture matching InvoiceGuard_Test_Invoice_01.pdf layout."""
        import tempfile, os
        from extraction.providers.local_ocr import LocalOCRExtractionProvider

        pdf_bytes = self._build_city_council_test_invoice_01_pdf()
        fd, path = tempfile.mkstemp(suffix='.pdf')
        os.close(fd)
        try:
            with open(path, 'wb') as f:
                f.write(pdf_bytes)
            res = LocalOCRExtractionProvider().extract(path, 'application/pdf')
        finally:
            if os.path.exists(path):
                os.remove(path)

        fields = res.fields
        self.assertEqual(fields['vendor_name'], 'ABC Office Supplies Ltd.')
        self.assertEqual(fields['invoice_number'], 'INV-2026-001')
        self.assertEqual(fields['invoice_date'], '2026-12-15')
        self.assertEqual(fields['due_date'], '2027-01-14')
        self.assertEqual(fields['po_number'], 'PO-2026-105')
        self.assertEqual(fields['subtotal'], 700.0)
        self.assertEqual(fields['tax_amount'], 56.0)
        self.assertEqual(fields['grand_total'], 756.0)

        # Source evidence preserved for dates & identifiers
        for k in ('vendor_name', 'invoice_number', 'invoice_date', 'due_date', 'po_number'):
            self.assertIn(k, res.source_evidence)
            self.assertIn('page', res.source_evidence[k])
            self.assertIn('bbox', res.source_evidence[k])
            self.assertIn('text', res.source_evidence[k])

    def test_parser_rejects_generic_invoice_word_and_preserves_po_prefix(self):
        from extraction.parser import parse_invoice_structure

        lines = [
            {'page': 1, 'text': 'CITY COUNCIL SUPPLIER INVOICE', 'confidence': 0.99, 'bbox': [0.25, 0.04, 0.75, 0.07]},
            {'page': 1, 'text': 'Apex Municipal Contractors Inc.', 'confidence': 0.99, 'bbox': [0.07, 0.10, 0.45, 0.13]},
            {'page': 1, 'text': '75 Oak Street, North Ward', 'confidence': 0.99, 'bbox': [0.07, 0.14, 0.35, 0.16]},
            {'page': 1, 'text': 'Invoice Reference: INVOICE', 'confidence': 0.99, 'bbox': [0.55, 0.10, 0.85, 0.12]},
            {'page': 1, 'text': 'Invoice Date: 15-12-2026', 'confidence': 0.99, 'bbox': [0.55, 0.13, 0.72, 0.15]},
            {'page': 1, 'text': 'Due Date: 14 January 2027', 'confidence': 0.99, 'bbox': [0.74, 0.13, 0.95, 0.15]},
            {'page': 1, 'text': 'PO # PO-2026-105', 'confidence': 0.99, 'bbox': [0.55, 0.16, 0.85, 0.18]},
        ]
        parsed = parse_invoice_structure(lines, image_quality_score=98.0)
        self.assertEqual(parsed['fields']['vendor_name'], 'Apex Municipal Contractors Inc.')
        # Generic word "INVOICE" must NOT be accepted as invoice_number
        self.assertIsNone(parsed['fields']['invoice_number'])
        self.assertEqual(parsed['fields']['invoice_date'], '2026-12-15')
        self.assertEqual(parsed['fields']['due_date'], '2027-01-14')
        self.assertEqual(parsed['fields']['po_number'], 'PO-2026-105')

    def test_parser_stacked_labels_conflicting_dates_and_confidence_calibration(self):
        from extraction.parser import parse_invoice_structure

        # Stacked labels + conflicting due date earlier than invoice date + low OCR quality
        lines = [
            {'page': 1, 'text': 'Metro Stationery Co.', 'confidence': 0.78, 'bbox': [0.08, 0.08, 0.40, 0.11]},
            {'page': 1, 'text': 'Invoice No.', 'confidence': 0.80, 'bbox': [0.55, 0.08, 0.70, 0.10]},
            {'page': 1, 'text': 'INV-9941-B', 'confidence': 0.76, 'bbox': [0.55, 0.11, 0.72, 0.13]},
            {'page': 1, 'text': 'Invoice Date', 'confidence': 0.85, 'bbox': [0.55, 0.15, 0.70, 0.17]},
            {'page': 1, 'text': 'Due Date', 'confidence': 0.85, 'bbox': [0.75, 0.15, 0.90, 0.17]},
            {'page': 1, 'text': '20/12/2026', 'confidence': 0.82, 'bbox': [0.55, 0.18, 0.70, 0.20]},
            {'page': 1, 'text': '10/12/2026', 'confidence': 0.82, 'bbox': [0.75, 0.18, 0.90, 0.20]},
        ]
        parsed = parse_invoice_structure(lines, image_quality_score=30.0)
        self.assertEqual(parsed['fields']['invoice_number'], 'INV-9941-B')
        self.assertEqual(parsed['fields']['invoice_date'], '2026-12-20')
        self.assertEqual(parsed['fields']['due_date'], '2026-12-10')
        # Confidence must NOT be 98-99%; conflicting date & low quality must drop due_date confidence well below 0.75
        self.assertLess(parsed['field_confidences']['due_date'], 0.60)
        self.assertLess(parsed['field_confidences']['invoice_number'], 0.75)


class EnterpriseModulesTestSuite(APITestCase):
    """Tests for Risk Engine, 3-Way Matching, Approval Separation of Duties, Audit, RBAC, and Exports."""

    def setUp(self):
        self.clerk = User.objects.create_user(
            username='clerk_sam',
            email='sam@citycouncil.gov',
            password='StrongPassword!2026',
            role=User.ROLE_CLERK,
        )
        self.reviewer = User.objects.create_user(
            username='rev_maya',
            email='maya@citycouncil.gov',
            password='StrongPassword!2026',
            role=User.ROLE_REVIEWER,
        )
        self.admin = User.objects.create_user(
            username='admin_root',
            email='admin@citycouncil.gov',
            password='StrongPassword!2026',
            role=User.ROLE_ADMIN,
        )
        ValidationConfig.get_active()
        self.vendor = Vendor.objects.create(
            name='Civic Infrastructure Corp.',
            tax_id='EIN-44-556677',
            is_verified=True,
        )

    def test_risk_matching_approvals_sod_audit_rbac_and_exports(self):
        from procurement.models import GoodsReceipt, GoodsReceiptLineItem, PurchaseOrder, PurchaseOrderLineItem
        from approvals.models import ApprovalWorkflow
        from audit.models import AuditEvent

        # 1. Create PO & GRN for 3-way matching
        po = PurchaseOrder.objects.create(
            po_number='PO-2026-999',
            vendor=self.vendor,
            department='Public Works',
            order_date=date.today() - timedelta(days=15),
        )
        po_line = PurchaseOrderLineItem.objects.create(
            purchase_order=po,
            line_number=1,
            description='Storm Drain Grates',
            quantity=Decimal('10.000'),
            unit_price=Decimal('100.00'),
        )
        po.recalculate_total()

        grn = GoodsReceipt.objects.create(
            grn_number='GRN-2026-999',
            purchase_order=po,
            received_by=self.clerk,
            received_date=date.today() - timedelta(days=10),
        )
        GoodsReceiptLineItem.objects.create(
            goods_receipt=grn,
            po_line_item=po_line,
            quantity_received=Decimal('10.000'),
        )

        # 2. Clerk uploads matching PDF invoice via /api/v1/
        self.client.force_authenticate(user=self.clerk)
        pdf = build_pdf_invoice_bytes(
            vendor_name='Civic Infrastructure Corp.',
            vendor_address='100 Civic Way',
            vendor_email='ar@civicinfra.example',
            vendor_tax_id='EIN-44-556677',
            invoice_number='CIC-2026-999',
            invoice_date=(date.today() - timedelta(days=5)).isoformat(),
            due_date=(date.today() + timedelta(days=25)).isoformat(),
            po_number='PO-2026-999',
            line_items=[('Storm Drain Grates', 10, 100.00, 1000.00)],
            subtotal=1000.00,
            tax_amount=80.00,
            shipping=0.00,
            discount=0.00,
            grand_total=1080.00,
        )
        up = self.client.post(
            '/api/v1/invoices/upload/',
            {'file': SimpleUploadedFile('cic_999.pdf', pdf, content_type='application/pdf')},
            format='multipart',
        )
        self.assertEqual(up.status_code, status.HTTP_201_CREATED)
        inv_id = up.data['id']
        self.assertEqual(up.data['matching_status'], 'matched')
        self.assertEqual(up.data['match_record']['match_type'], 'three_way')
        self.assertIsNotNone(up.data['risk_assessment'])

        # 3. Separation of duties: clerk who uploaded cannot approve their own workflow
        wf_id = up.data['approval_workflow']['id']
        self_approve = self.client.post(
            f'/api/v1/approvals/workflows/{wf_id}/action/',
            {'decision': 'approved', 'comment': 'Self approval attempt'},
            format='json',
        )
        self.assertEqual(self_approve.status_code, status.HTTP_403_FORBIDDEN)

        # RBAC: clerk cannot access admin user directory
        self.assertEqual(self.client.get('/api/v1/auth/users/').status_code, status.HTTP_403_FORBIDDEN)

        # Immutable audit log: POST/DELETE blocked with 405
        AuditEvent.record('INVOICE_UPLOADED', 'invoice', inv_id, 'Uploaded CIC-2026-999', actor=self.clerk)
        self.assertEqual(self.client.get('/api/v1/audit/').status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.post('/api/v1/audit/', {}, format='json').status_code, status.HTTP_405_METHOD_NOT_ALLOWED)

        # 4. Reviewer approves workflow step cleanly
        self.client.force_authenticate(user=self.reviewer)
        rev_approve = self.client.post(
            f'/api/v1/approvals/workflows/{wf_id}/action/',
            {'decision': 'approved', 'comment': '3-way match verified'},
            format='json',
        )
        self.assertEqual(rev_approve.status_code, status.HTTP_200_OK)
        self.assertEqual(rev_approve.data['status'], ApprovalWorkflow.STATUS_APPROVED)

        # 5. Admin accesses user list & CSV/PDF report exports
        self.client.force_authenticate(user=self.admin)
        self.assertEqual(self.client.get('/api/v1/auth/users/').status_code, status.HTTP_200_OK)
        csv_resp = self.client.get('/api/v1/analytics/export/?export_format=csv')
        self.assertEqual(csv_resp.status_code, status.HTTP_200_OK)
        self.assertIn(b'CIC-2026-999', csv_resp.content)
        pdf_resp = self.client.get('/api/v1/analytics/export/?export_format=pdf')
        self.assertEqual(pdf_resp.status_code, status.HTTP_200_OK)
        self.assertTrue(pdf_resp.content.startswith(b'%PDF'))


class AuthenticationSecurityTestSuite(APITestCase):
    """Tests for Email/Username + Password Login, Signup role restrictions, JWT refresh/logout, Password Reset, and OTP/Google removal."""

    def test_username_and_email_login_and_invalid_credentials(self):
        user = User.objects.create_user(
            username='clerk_login_01',
            email='clerk.login@citycouncil.gov',
            password='StrongPassword!2026',
            role=User.ROLE_CLERK,
        )

        # Login with username
        r_user = self.client.post(
            '/api/auth/login/',
            {'username': 'clerk_login_01', 'password': 'StrongPassword!2026'},
            format='json',
        )
        self.assertEqual(r_user.status_code, status.HTTP_200_OK)
        self.assertIn('access', r_user.data)
        self.assertIn('refresh', r_user.data)
        self.assertEqual(r_user.data['user']['username'], user.username)

        # Login with email
        r_email = self.client.post(
            '/api/auth/login/',
            {'username': 'clerk.login@citycouncil.gov', 'password': 'StrongPassword!2026'},
            format='json',
        )
        self.assertEqual(r_email.status_code, status.HTTP_200_OK)
        self.assertIn('access', r_email.data)

        # Invalid password must return 401
        r_bad = self.client.post(
            '/api/auth/login/',
            {'username': 'clerk.login@citycouncil.gov', 'password': 'WrongPassword!123'},
            format='json',
        )
        self.assertEqual(r_bad.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_signup_prevents_admin_escalation_and_duplicate_email(self):
        # Self-signup attempting role='admin' must still be restricted to AP Clerk
        reg = self.client.post(
            '/api/auth/register/',
            {
                'username': 'new_clerk_01',
                'email': 'newclerk@citycouncil.gov',
                'phone_number': '+919988776655',
                'first_name': 'New',
                'last_name': 'Clerk',
                'organization_name': 'City Finance',
                'account_type': 'ap_clerk',
                'role': 'admin',
                'terms_accepted': True,
                'password': 'StrongPassword!2026',
                'password_confirm': 'StrongPassword!2026',
            },
            format='json',
        )
        self.assertEqual(reg.status_code, status.HTTP_201_CREATED)
        self.assertEqual(reg.data['user']['role'], User.ROLE_CLERK)
        self.assertIn('access', reg.data)

        # Duplicate email must be rejected
        dup = self.client.post(
            '/api/auth/register/',
            {
                'username': 'new_clerk_02',
                'email': 'newclerk@citycouncil.gov',
                'first_name': 'Dup',
                'last_name': 'Clerk',
                'password': 'StrongPassword!2026',
                'password_confirm': 'StrongPassword!2026',
            },
            format='json',
        )
        self.assertEqual(dup.status_code, status.HTTP_400_BAD_REQUEST)

    def test_jwt_refresh_logout_and_role_permissions(self):
        clerk = User.objects.create_user(
            username='clerk_perm_01',
            email='clerk.perm@citycouncil.gov',
            password='StrongPassword!2026',
            role=User.ROLE_CLERK,
        )

        # Non-admin clerk cannot access admin-only user list
        self.client.force_authenticate(user=clerk)
        admin_list = self.client.get('/api/auth/users/')
        self.assertEqual(admin_list.status_code, status.HTTP_403_FORBIDDEN)
        self.client.force_authenticate(user=None)

        # Login -> Refresh -> Logout blacklist
        login_resp = self.client.post(
            '/api/auth/login/',
            {'username': 'clerk_perm_01', 'password': 'StrongPassword!2026'},
            format='json',
        )
        self.assertEqual(login_resp.status_code, status.HTTP_200_OK)
        refresh_token = login_resp.data['refresh']
        access_token = login_resp.data['access']

        refresh_resp = self.client.post('/api/auth/refresh/', {'refresh': refresh_token}, format='json')
        self.assertEqual(refresh_resp.status_code, status.HTTP_200_OK)
        self.assertIn('access', refresh_resp.data)
        new_refresh = refresh_resp.data.get('refresh', refresh_token)

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access_token}')
        logout_resp = self.client.post('/api/auth/logout/', {'refresh': new_refresh}, format='json')
        self.assertEqual(logout_resp.status_code, status.HTTP_200_OK)

        # Blacklisted refresh token must fail
        reuse_resp = self.client.post('/api/auth/refresh/', {'refresh': new_refresh}, format='json')
        self.assertEqual(reuse_resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_forgot_password_enumeration_safe_and_reset_confirm(self):
        from django.contrib.auth.tokens import default_token_generator
        from django.utils.encoding import force_bytes
        from django.utils.http import urlsafe_base64_encode

        user = User.objects.create_user(
            username='reset_tester',
            email='reset.tester@citycouncil.gov',
            password='OldPassword!2026',
            role=User.ROLE_CLERK,
        )

        # Enumeration-safe: both existing and unknown email return 200 with generic message
        r_known = self.client.post('/api/auth/forgot-password/', {'email': 'reset.tester@citycouncil.gov'}, format='json')
        r_unknown = self.client.post('/api/auth/forgot-password/', {'email': 'nobody@citycouncil.gov'}, format='json')
        self.assertEqual(r_known.status_code, status.HTTP_200_OK)
        self.assertEqual(r_unknown.status_code, status.HTTP_200_OK)
        self.assertEqual(r_known.data['detail'], r_unknown.data['detail'])

        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = default_token_generator.make_token(user)

        # Confirm reset succeeds and updates password
        r_reset = self.client.post(
            '/api/auth/reset-password/',
            {
                'uid': uid,
                'token': token,
                'new_password': 'NewStrongPassword!2026',
                'confirm_password': 'NewStrongPassword!2026',
            },
            format='json',
        )
        self.assertEqual(r_reset.status_code, status.HTTP_200_OK)

        # Can now login with new password, and old token cannot be reused
        r_login = self.client.post(
            '/api/auth/login/',
            {'username': 'reset.tester@citycouncil.gov', 'password': 'NewStrongPassword!2026'},
            format='json',
        )
        self.assertEqual(r_login.status_code, status.HTTP_200_OK)

        r_reuse = self.client.post(
            '/api/auth/reset-password/',
            {
                'uid': uid,
                'token': token,
                'new_password': 'AnotherPassword!2026',
                'confirm_password': 'AnotherPassword!2026',
            },
            format='json',
        )
        self.assertEqual(r_reuse.status_code, status.HTTP_400_BAD_REQUEST)

    def test_removed_otp_and_google_endpoints_return_404(self):
        self.assertEqual(self.client.post('/api/auth/phone/send-otp/', {}, format='json').status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(self.client.post('/api/auth/email/send-otp/', {}, format='json').status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(self.client.post('/api/auth/google/', {}, format='json').status_code, status.HTTP_404_NOT_FOUND)



