"""Generate realistic multi-scenario PDF & scanned-image invoice fixtures for testing/demo mode."""
import io
import os
import random
from datetime import date, timedelta

import cv2
import numpy as np
from django.core.files.base import ContentFile
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas


def build_pdf_invoice_bytes(
    vendor_name: str,
    vendor_address: str,
    vendor_email: str,
    vendor_tax_id: str,
    invoice_number: str,
    invoice_date: str,
    due_date: str,
    po_number: str,
    line_items: list,
    subtotal: float,
    tax_amount: float,
    shipping: float,
    discount: float,
    grand_total: float,
    omit_fields: set | None = None,
) -> bytes:
    """Create a realistic supplier invoice PDF using ReportLab."""
    omit = omit_fields or set()
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=letter)
    w, h = letter

    # Header band
    c.setFont('Helvetica-Bold', 16)
    if 'vendor_name' not in omit and vendor_name:
        c.drawString(50, h - 55, vendor_name)
    c.setFont('Helvetica', 9.5)
    y = h - 72
    if 'vendor_address' not in omit and vendor_address:
        c.drawString(50, y, vendor_address)
        y -= 14
    if 'vendor_email' not in omit and vendor_email:
        c.drawString(50, y, vendor_email)
        y -= 14
    if 'vendor_tax_id' not in omit and vendor_tax_id:
        c.drawString(50, y, f'Tax ID: {vendor_tax_id}')

    c.setFont('Helvetica-Bold', 20)
    c.drawRightString(w - 50, h - 55, 'INVOICE')
    c.setFont('Helvetica', 10)
    meta_y = h - 78
    if 'invoice_number' not in omit and invoice_number:
        c.drawRightString(w - 50, meta_y, f'Invoice #: {invoice_number}')
        meta_y -= 15
    if 'invoice_date' not in omit and invoice_date:
        c.drawRightString(w - 50, meta_y, f'Invoice Date: {invoice_date}')
        meta_y -= 15
    if 'due_date' not in omit and due_date:
        c.drawRightString(w - 50, meta_y, f'Due Date: {due_date}')
        meta_y -= 15
    if po_number:
        c.drawRightString(w - 50, meta_y, f'PO Number: {po_number}')

    # Bill To
    c.setFont('Helvetica-Bold', 10)
    c.drawString(50, h - 160, 'Bill To:')
    c.setFont('Helvetica', 10)
    c.drawString(50, h - 175, 'City Council Accounts Payable Department')
    c.drawString(50, h - 190, '100 Civic Center Plaza, Municipal Hall')

    # Table Header
    ty = h - 235
    c.line(50, ty + 14, w - 50, ty + 14)
    c.setFont('Helvetica-Bold', 9.5)
    c.drawString(50, ty, 'Description')
    c.drawRightString(355, ty, 'Qty')
    c.drawRightString(445, ty, 'Unit Price')
    c.drawRightString(w - 50, ty, 'Amount')
    c.line(50, ty - 6, w - 50, ty - 6)

    c.setFont('Helvetica', 9.5)
    ty -= 24
    for desc, qty, price, total in line_items:
        c.drawString(50, ty, desc)
        c.drawRightString(355, ty, f'{qty:.2f}' if isinstance(qty, float) else str(qty))
        c.drawRightString(445, ty, f'${price:,.2f}')
        c.drawRightString(w - 50, ty, f'${total:,.2f}')
        ty -= 20

    # Summary Totals
    ty -= 18
    c.line(340, ty + 10, w - 50, ty + 10)
    c.setFont('Helvetica', 10)
    c.drawString(350, ty, 'Subtotal:')
    c.drawRightString(w - 50, ty, f'${subtotal:,.2f}')
    ty -= 18
    c.drawString(350, ty, 'Sales Tax:')
    c.drawRightString(w - 50, ty, f'${tax_amount:,.2f}')
    if shipping:
        ty -= 18
        c.drawString(350, ty, 'Shipping Charges:')
        c.drawRightString(w - 50, ty, f'${shipping:,.2f}')
    if discount:
        ty -= 18
        c.drawString(350, ty, 'Discount:')
        c.drawRightString(w - 50, ty, f'-${discount:,.2f}')
    ty -= 22
    c.setFont('Helvetica-Bold', 11.5)
    if 'grand_total' not in omit and grand_total is not None:
        c.drawString(350, ty, 'Grand Total:')
        c.drawRightString(w - 50, ty, f'${grand_total:,.2f}')

    c.setFont('Helvetica', 8.5)
    c.drawString(50, 60, 'Payment Terms: Net 30. Remit via municipal ACH portal.')
    c.save()
    return buf.getvalue()


def build_blurry_scanned_png_bytes(
    vendor_name: str,
    invoice_number: str,
    invoice_date: str,
    due_date: str,
    subtotal: float,
    tax_amount: float,
    grand_total: float,
    blur_radius: float = 3.2,
) -> bytes:
    """Render a realistic degraded/blurry scanned supplier invoice PNG."""
    img = Image.new('RGB', (1200, 1550), color=(248, 247, 242))
    draw = ImageDraw.Draw(img)
    try:
        font_lg = ImageFont.truetype('arial.ttf', 34)
        font_md = ImageFont.truetype('arial.ttf', 24)
        font_sm = ImageFont.truetype('arial.ttf', 20)
    except Exception:
        font_lg = ImageFont.load_default()
        font_md = ImageFont.load_default()
        font_sm = ImageFont.load_default()

    draw.text((80, 90), vendor_name, fill=(30, 30, 35), font=font_lg)
    draw.text((80, 140), '774 Oak Industrial Blvd, Metro City', fill=(70, 70, 75), font=font_sm)
    draw.text((80, 175), 'Tax ID: EIN-44-910283', fill=(70, 70, 75), font=font_sm)

    draw.text((850, 90), 'INVOICE', fill=(25, 25, 30), font=font_lg)
    draw.text((760, 150), f'Invoice #: {invoice_number}', fill=(40, 40, 45), font=font_md)
    draw.text((760, 190), f'Invoice Date: {invoice_date}', fill=(40, 40, 45), font=font_md)
    draw.text((760, 230), f'Due Date: {due_date}', fill=(40, 40, 45), font=font_md)

    draw.line([(80, 340), (1120, 340)], fill=(120, 120, 120), width=2)
    draw.text((80, 360), 'Description                         Qty       Unit Price      Amount', fill=(20, 20, 25), font=font_md)
    draw.line([(80, 400), (1120, 400)], fill=(120, 120, 120), width=2)
    draw.text((80, 430), f'Streetlight Pole Replacement         4        $325.00       ${subtotal:,.2f}', fill=(45, 45, 50), font=font_md)

    draw.text((720, 620), f'Subtotal:       ${subtotal:,.2f}', fill=(35, 35, 40), font=font_md)
    draw.text((720, 665), f'Sales Tax:      ${tax_amount:,.2f}', fill=(35, 35, 40), font=font_md)
    draw.text((720, 720), f'Grand Total:    ${grand_total:,.2f}', fill=(15, 15, 20), font=font_lg)

    # Apply subtle paper texture noise and optical Gaussian blur
    arr = np.array(img, dtype=np.int16)
    rng = np.random.default_rng(42)
    noise = rng.integers(-6, 7, size=arr.shape)
    arr = np.clip(arr + noise, 0, 255).astype(np.uint8)
    out = Image.fromarray(arr).filter(ImageFilter.GaussianBlur(radius=blur_radius))
    buf = io.BytesIO()
    out.save(buf, format='PNG')
    return buf.getvalue()


def generate_demo_sample_invoices(user):
    """
    Generate real PDF/PNG documents covering all 5 test scenarios and run them through
    the real extraction + validation pipeline, clearly marked is_demo_data=True.
    """
    from extraction.preprocessor import validate_uploaded_file
    from .models import Invoice, ReviewHistory
    from .pipeline import process_invoice_full_pipeline

    today = date.today()
    d_issue = (today - timedelta(days=12)).isoformat()
    d_due = (today + timedelta(days=18)).isoformat()

    samples = [
        {
            'filename': 'demo_normal_metro_civil.pdf',
            'bytes': build_pdf_invoice_bytes(
                vendor_name='Metro Civil Engineering Ltd.',
                vendor_address='420 Municipal Parkway, Suite 210',
                vendor_email='ar@metrocivil.example',
                vendor_tax_id='TAX-9045122',
                invoice_number='MCE-2026-1042',
                invoice_date=d_issue,
                due_date=d_due,
                po_number='PO-2026-881',
                line_items=[
                    ('Roadway Asphalt Patching Crew', 10, 450.00, 4500.00),
                    ('Traffic Control Signage Rental', 5, 120.00, 600.00),
                ],
                subtotal=5100.00,
                tax_amount=408.00,
                shipping=0.00,
                discount=0.00,
                grand_total=5508.00,
            ),
        },
        {
            'filename': 'demo_missing_info_apex_utilities.pdf',
            'bytes': build_pdf_invoice_bytes(
                vendor_name='Apex Municipal Water Co.',
                vendor_address='88 Reservoir Road',
                vendor_email='billing@apexwater.example',
                vendor_tax_id='TAX-3319844',
                invoice_number='',
                invoice_date=d_issue,
                due_date='',
                po_number='PO-2026-790',
                line_items=[('Pump Station Valve Inspection', 4, 250.00, 1000.00)],
                subtotal=1000.00,
                tax_amount=80.00,
                shipping=0.00,
                discount=0.00,
                grand_total=1080.00,
                omit_fields={'invoice_number', 'due_date'},
            ),
        },
        {
            'filename': 'demo_blurry_scan_nordic_lighting.png',
            'bytes': build_blurry_scanned_png_bytes(
                vendor_name='Nordic Streetlight Systems Inc.',
                invoice_number='NSS-8821',
                invoice_date=d_issue,
                due_date=d_due,
                subtotal=1300.00,
                tax_amount=104.00,
                grand_total=1404.00,
                blur_radius=3.5,
            ),
        },
        {
            'filename': 'demo_duplicate_metro_civil.pdf',
            'bytes': build_pdf_invoice_bytes(
                vendor_name='Metro Civil Engineering Limited',
                vendor_address='420 Municipal Parkway, Suite 210',
                vendor_email='ar@metrocivil.example',
                vendor_tax_id='TAX-9045122',
                invoice_number='MCE-2026-1042',
                invoice_date=d_issue,
                due_date=d_due,
                po_number='PO-2026-881',
                line_items=[
                    ('Roadway Asphalt Patching Crew', 10, 450.00, 4500.00),
                    ('Traffic Control Signage Rental', 5, 120.00, 600.00),
                ],
                subtotal=5100.00,
                tax_amount=408.00,
                shipping=0.00,
                discount=0.00,
                grand_total=5508.00,
            ),
        },
        {
            'filename': 'demo_incorrect_total_greenparks.pdf',
            'bytes': build_pdf_invoice_bytes(
                vendor_name='GreenParks Landscaping Corp.',
                vendor_address='15 Botanical Ave',
                vendor_email='invoices@greenparks.example',
                vendor_tax_id='TAX-6620115',
                invoice_number='GP-2026-309',
                invoice_date=d_issue,
                due_date=d_due,
                po_number='PO-2026-905',
                line_items=[('Municipal Park Turf Maintenance', 8, 300.00, 2400.00)],
                subtotal=2400.00,
                tax_amount=192.00,
                shipping=0.00,
                discount=0.00,
                grand_total=2892.00,  # Intentional $300 overcharge mismatch
            ),
        },
    ]

    created = []
    for item in samples:
        cf = ContentFile(item['bytes'], name=item['filename'])
        mime_type, sha256, size = validate_uploaded_file(cf)
        inv = Invoice.objects.create(
            uploaded_by=user,
            original_filename=item['filename'],
            file=cf,
            file_mime_type=mime_type,
            file_size=size,
            file_sha256=sha256,
            is_demo_data=True,
            status=Invoice.STATUS_UPLOADING,
            processing_stage=Invoice.STATUS_UPLOADING,
        )
        ReviewHistory.objects.create(
            invoice=inv,
            actor=user,
            action=ReviewHistory.ACTION_UPLOADED,
            note='Uploaded demo test fixture document.',
        )
        process_invoice_full_pipeline(inv, actor=user)
        created.append(inv)
    return created
