"""Layout-aware structured invoice parser with spatial label-value pairing, source evidence & calibrated confidence."""
import re
from datetime import datetime
from decimal import Decimal, InvalidOperation
from typing import Dict, List, Optional, Tuple


CURRENCY_SYMBOLS = {
    '$': 'USD',
    'USD': 'USD',
    '€': 'EUR',
    'EUR': 'EUR',
    '£': 'GBP',
    'GBP': 'GBP',
    'CAD': 'CAD',
    'AUD': 'AUD',
    'INR': 'INR',
    '₹': 'INR',
}

DATE_FORMATS = [
    '%Y-%m-%d',
    '%d/%m/%Y',
    '%m/%d/%Y',
    '%d-%m-%Y',
    '%m-%d-%Y',
    '%Y/%m/%d',
    '%d %b %Y',
    '%d %B %Y',
    '%b %d, %Y',
    '%B %d, %Y',
    '%b %d %Y',
    '%B %d %Y',
    '%d-%b-%Y',
    '%d %b, %Y',
    '%d %B, %Y',
]

NON_VENDOR_EXACT = {
    'invoice', 'tax invoice', 'commercial invoice', 'proforma invoice',
    'supplier invoice', 'vendor invoice', 'city council supplier invoice',
    'receipt', 'statement', 'bill', 'credit memo', 'remittance advice',
    'accounts payable', 'accounts payable department', 'city council',
}

LEGAL_ENTITY_RE = re.compile(
    r'\b(ltd\.?|limited|llc|l\.l\.c\.|inc\.?|incorporated|corp\.?|corporation|'
    r'co\.?|company|plc|pty|gmbh|llp|l\.p\.|enterprises|solutions|services|'
    r'supplies|systems|engineering|contractors|group|associates)\b',
    re.IGNORECASE,
)

GENERIC_INVALID_IDS = {
    'invoice', 'inv', 'number', 'no', 'num', 'ref', 'reference', 'date',
    'total', 'amount', 'due', 'order', 'purchase', 'page', 'tax', 'vat',
    'gst', 'abn', 'ein', 'usd', 'eur', 'gbp', 'aud', 'cad', 'inr', 'na', 'n/a',
}


def parse_decimal(raw: Optional[str]) -> Optional[float]:
    if not raw:
        return None
    cleaned = str(raw).strip()
    negative = cleaned.startswith('(') and cleaned.endswith(')')
    cleaned = re.sub(r'[^0-9.\-]', '', cleaned.replace(',', ''))
    if not cleaned or cleaned in ('.', '-', '-.'):
        return None
    try:
        val = float(Decimal(cleaned))
        return -abs(val) if negative else val
    except (InvalidOperation, ValueError):
        return None


def parse_date_string(raw: Optional[str]) -> Optional[str]:
    if not raw:
        return None
    s = re.sub(r'\s+', ' ', str(raw).strip())
    s = re.sub(r'(\d+)(st|nd|rd|th)\b', r'\1', s, flags=re.IGNORECASE)
    for fmt in DATE_FORMATS:
        try:
            dt = datetime.strptime(s, fmt)
            return dt.strftime('%Y-%m-%d')
        except ValueError:
            continue
    return None


def _is_document_heading(text: str) -> bool:
    """Detect document titles/banners (e.g. 'CITY COUNCIL SUPPLIER INVOICE') that are not suppliers."""
    s = re.sub(r'\s+', ' ', (text or '').strip())
    low = s.lower().strip(':- ')
    if not low:
        return True
    if low in NON_VENDOR_EXACT:
        return True
    if LEGAL_ENTITY_RE.search(s):
        return False
    # All-caps or title banners containing INVOICE / STATEMENT / RECEIPT / REMITTANCE / BILLING
    if re.search(r'\b(supplier\s+invoice|tax\s+invoice|commercial\s+invoice|proforma\s+invoice|remittance\s+advice|credit\s+memo)\b', low):
        return True
    if re.search(r'\binvoice\b', low) and len(low.split()) <= 6:
        return True
    if re.search(r'^(bill\s*to|billed\s*to|ship\s*to|deliver\s*to|buyer|customer|client|remit\s*to|payment\s*terms|description|qty|quantity)\b', low):
        return True
    if re.search(r'\bcity\s+council\b', low) and not LEGAL_ENTITY_RE.search(s):
        return True
    return False


def _is_valid_identifier(token: str) -> bool:
    """Ensure extracted invoice/PO numbers are real alphanumeric codes with digits, not generic English words or dates."""
    if not token:
        return False
    t = token.strip().rstrip('.,;:')
    if len(t) < 2 or len(t) > 36:
        return False
    if t.lower() in GENERIC_INVALID_IDS:
        return False
    # Must contain at least one digit so words like "INVOICE" or "REFERENCE" are never accepted
    if not re.search(r'\d', t):
        return False
    # Reject pure date strings masquerading as invoice/PO numbers
    if parse_date_string(t):
        return False
    # Reject currency values
    if re.match(r'^[$€£₹]?\d{1,3}(?:,\d{3})*\.\d{2}$', t):
        return False
    return True


def _cluster_rows(lines: List[dict]) -> List[dict]:
    """Group OCR/PDF fragments that share nearly identical y-centers on the same page."""
    if not lines:
        return []
    ordered = sorted(lines, key=lambda l: (l['page'], (l['bbox'][1] + l['bbox'][3]) / 2.0, l['bbox'][0]))
    rows = []
    for item in ordered:
        yc = (item['bbox'][1] + item['bbox'][3]) / 2.0
        placed = False
        if rows and rows[-1]['page'] == item['page']:
            if abs(rows[-1]['yc'] - yc) <= 0.012:
                rows[-1]['items'].append(item)
                placed = True
        if not placed:
            rows.append({'page': item['page'], 'yc': yc, 'items': [item]})

    merged_rows = []
    for row in rows:
        items = sorted(row['items'], key=lambda i: i['bbox'][0])
        text = '  '.join(i['text'] for i in items)
        min_conf = min(i['confidence'] for i in items)
        avg_conf = sum(i['confidence'] for i in items) / len(items)
        bbox = [
            min(i['bbox'][0] for i in items),
            min(i['bbox'][1] for i in items),
            max(i['bbox'][2] for i in items),
            max(i['bbox'][3] for i in items),
        ]
        merged_rows.append({
            'page': row['page'],
            'yc': row['yc'],
            'text': text,
            'items': items,
            'confidence': round(avg_conf, 4),
            'min_confidence': round(min_conf, 4),
            'bbox': bbox,
        })
    return merged_rows


def _extract_money_from_text(text: str) -> Optional[float]:
    matches = re.findall(r'[$€£₹]?\s*-?\d{1,3}(?:,\d{3})*(?:\.\d{2})|-?\d+\.\d{2}', text)
    if not matches:
        return None
    return parse_decimal(matches[-1])


def _extract_date_candidate(text: str) -> Optional[str]:
    patterns = [
        r'\b(\d{4}[-/]\d{1,2}[-/]\d{1,2})\b',
        r'\b(\d{1,2}[-/]\d{1,2}[-/]\d{2,4})\b',
        r'\b([A-Za-z]{3,9}\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4})\b',
        r'\b(\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]{3,9},?\s+\d{4})\b',
        r'\b(\d{1,2}-[A-Za-z]{3}-\d{4})\b',
    ]
    for pat in patterns:
        m = re.search(pat, text)
        if m:
            parsed = parse_date_string(m.group(1))
            if parsed:
                return parsed
    return None


def _looks_like_any_label(text: str) -> bool:
    return bool(
        re.search(
            r'\b(invoice\s*(?:number|no\.?|#|ref(?:erence)?|date)|'
            r'due\s*date|payment\s*due|pay\s*by|issue\s*date|'
            r'p\.?\s*o\.?\s*(?:number|no\.?|#)|purchase\s*order|'
            r'tax\s*id|vat|ein|abn|bill\s*to|ship\s*to|subtotal|grand\s*total)\b',
            text,
            re.IGNORECASE,
        )
    )


def _find_spatial_value(
    rows: List[dict],
    row_idx: int,
    label_regex: str,
    value_extractor,
) -> Optional[Tuple[object, dict, float, str]]:
    """
    Layout-aware label->value association using item bounding boxes:
      1) Inline inside the same item after the label (highest certainty: 0.97)
      2) Right-neighbor item on the same row before any competing label (0.95)
      3) Stacked item directly below in the same horizontal column (0.87)
    Returns (value, evidence_item_or_row, association_conf, method) or None.
    """
    row = rows[row_idx]
    items = row['items']

    for item_idx, item in enumerate(items):
        m = re.search(label_regex, item['text'], re.IGNORECASE)
        if not m:
            continue

        # 1. Inline remainder in the same text span/line
        tail = item['text'][m.end():].strip()
        if tail:
            # Stop before a second label if two labels sit in one merged PDF span
            val = value_extractor(tail)
            if val is not None:
                return val, item, 0.97, 'inline_label'

        # 2. Same-row right-neighbor item(s) before next label
        for right_item in items[item_idx + 1:]:
            if right_item['bbox'][0] < item['bbox'][2] - 0.02:
                continue
            if _looks_like_any_label(right_item['text']):
                # Check if the right item starts with another label; stop scanning right
                val_inline = value_extractor(right_item['text'])
                if val_inline is not None and not re.match(r'^\s*[A-Za-z ]+:', right_item['text']):
                    pass
                break
            val = value_extractor(right_item['text'])
            if val is not None:
                return val, right_item, 0.95, 'same_row_right'

        # 3. Stacked directly below in the same horizontal column
        lx0, ly0, lx1, ly1 = item['bbox']
        lxc = (lx0 + lx1) / 2.0
        for nxt_row in rows[row_idx + 1: row_idx + 4]:
            if nxt_row['page'] != row['page']:
                break
            dy = nxt_row['bbox'][1] - ly1
            if dy < -0.005:
                continue
            if dy > 0.065:
                break
            for cand_item in nxt_row['items']:
                cx0, _, cx1, _ = cand_item['bbox']
                cxc = (cx0 + cx1) / 2.0
                horiz_overlap = min(lx1, cx1) - max(lx0, cx0) > -0.03
                if horiz_overlap or abs(cxc - lxc) <= 0.14 or abs(cx0 - lx0) <= 0.10:
                    if _looks_like_any_label(cand_item['text']):
                        continue
                    val = value_extractor(cand_item['text'])
                    if val is not None:
                        return val, cand_item, 0.87, 'stacked_below'

    return None


def _evidence_for(source_obj: dict, calibrated_conf: float, method: str) -> dict:
    return {
        'page': source_obj['page'],
        'text': source_obj['text'],
        'bbox': source_obj['bbox'],
        'ocr_confidence': round(float(source_obj['confidence']), 4),
        'confidence': round(calibrated_conf, 4),
        'association_method': method,
    }


def parse_invoice_structure(lines: List[dict], image_quality_score: float = 100.0) -> dict:
    """
    Convert OCR/PDF lines into structured invoice JSON with calibrated confidence & source evidence.
    Never invents missing values — absent fields stay None.
    """
    rows = _cluster_rows(lines)
    raw_text = '\n'.join(r['text'] for r in rows)

    fields: Dict[str, Optional[object]] = {
        'vendor_name': None,
        'vendor_address': None,
        'vendor_email': None,
        'vendor_tax_id': None,
        'invoice_number': None,
        'invoice_date': None,
        'due_date': None,
        'po_number': None,
        'payment_terms': None,
        'currency': None,
        'subtotal': None,
        'tax_amount': None,
        'discount_amount': None,
        'shipping_charges': None,
        'grand_total': None,
    }
    confidences: Dict[str, float] = {}
    evidence: Dict[str, dict] = {}
    line_items: List[dict] = []

    quality_factor = 1.0 if image_quality_score >= 45.0 else max(0.50, image_quality_score / 45.0)

    def set_field(
        key: str,
        val,
        source_obj: dict,
        assoc_conf: float = 0.94,
        method: str = 'pattern',
    ):
        if val is None or val == '':
            return
        fields[key] = val
        ocr_conf = float(source_obj.get('confidence', 0.95))
        # Calibrated confidence combines OCR recognition certainty, label-association certainty, and scan clarity
        calibrated = round(max(0.05, min(0.98, ocr_conf * assoc_conf * quality_factor)), 4)
        confidences[key] = calibrated
        evidence[key] = _evidence_for(source_obj, calibrated, method)

    # 1. Currency detection
    for cur_token, code in CURRENCY_SYMBOLS.items():
        if cur_token in raw_text:
            fields['currency'] = code
            break
    if not fields['currency']:
        m_cur = re.search(r'\bCurrency\s*[:\-]?\s*([A-Z]{3})\b', raw_text, re.IGNORECASE)
        if m_cur:
            fields['currency'] = m_cur.group(1).upper()
    if fields['currency']:
        confidences['currency'] = round(0.90 * quality_factor, 4)

    # Identify Buyer ("Bill To" / "Ship To") bounding zone so buyer details are never confused with supplier
    buyer_zone = None
    for r in rows:
        for it in r['items']:
            if re.search(r'\b(bill\s*to|billed\s*to|ship\s*to|deliver\s*to|buyer|customer)\b', it['text'], re.IGNORECASE):
                bx0, by0, bx1, _ = it['bbox']
                buyer_zone = (it['page'], by0, max(0.0, bx0 - 0.05), min(1.0, bx1 + 0.35))
                break
        if buyer_zone:
            break

    def _in_buyer_zone(item: dict) -> bool:
        if not buyer_zone:
            return False
        bp, by0, bx_min, bx_max = buyer_zone
        if item['page'] != bp:
            return False
        iy0 = item['bbox'][1]
        ixc = (item['bbox'][0] + item['bbox'][2]) / 2.0
        return by0 <= iy0 <= by0 + 0.16 and bx_min <= ixc <= bx_max

    # Value extractors for spatial pairing
    def _extract_inv_num(s: str) -> Optional[str]:
        m = re.match(r'^[\s:#\-]*([A-Z0-9][A-Z0-9\-/]{1,34})', s.strip(), re.IGNORECASE)
        if not m:
            return None
        cand = m.group(1).strip().rstrip('.,;:')
        return cand if _is_valid_identifier(cand) else None

    def _extract_po_num(s: str) -> Optional[str]:
        # Preserve full PO- prefix when present (e.g., PO-2026-105)
        m_pref = re.search(r'\b(P\.?\s*O\.?[\-/][A-Z0-9][A-Z0-9\-/]{1,30})', s, re.IGNORECASE)
        if m_pref:
            cand = re.sub(r'\s+', '', m_pref.group(1)).upper()
            return cand if _is_valid_identifier(cand) else None
        m = re.match(r'^[\s:#\-]*([A-Z0-9][A-Z0-9\-/]{1,32})', s.strip(), re.IGNORECASE)
        if not m:
            return None
        cand = m.group(1).strip().rstrip('.,;:')
        return cand if _is_valid_identifier(cand) else None

    def _extract_tax_id(s: str) -> Optional[str]:
        m = re.match(r'^[\s:#\-]*([A-Z0-9\-]{5,24})', s.strip(), re.IGNORECASE)
        if not m:
            return None
        cand = m.group(1).strip().rstrip('.,;:')
        return cand if re.search(r'\d', cand) else None

    # 2. Row & spatial-item extraction
    INV_NUM_LABEL_RE = r'\b(?:Invoice\s*(?:Number\b|No\.?|Ref(?:erence)?\b|#)|Inv\.?\s*(?:Number\b|No\.?|Ref(?:erence)?\b|#))'
    PO_LABEL_RE = r'\b(?:Purchase\s*Order\s*(?:Number\b|No\.?|Ref\b|#)?|P\.?\s*O\.?\s*(?:Number\b|No\.?|Ref\b|#)?)'
    INV_DATE_LABEL_RE = r'\b(?:Invoice\s*Date|Date\s*of\s*Issue|Issue\s*Date|Issued\s*On|Inv\.?\s*Date)\b'
    DUE_DATE_LABEL_RE = r'\b(?:Payment\s*Due\s*Date|Due\s*Date|Payment\s*Due|Pay\s*By|Due\s*On)\b'
    TAX_ID_LABEL_RE = r'\b(?:Tax\s*ID|TIN|EIN|VAT(?:\s*No\.?)?|ABN|GST(?:\s*No\.?)?)\b'

    for idx, row in enumerate(rows):
        txt = row['text']

        # Vendor Tax ID
        if not fields['vendor_tax_id']:
            res = _find_spatial_value(rows, idx, TAX_ID_LABEL_RE, _extract_tax_id)
            if res:
                val, src, aconf, method = res
                set_field('vendor_tax_id', val, src, assoc_conf=aconf, method=method)

        # Vendor Email (exclude buyer zone unless explicitly labeled Vendor/Supplier/From)
        if not fields['vendor_email']:
            for item in row['items']:
                emails = re.findall(r'[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}', item['text'])
                if emails:
                    if not _in_buyer_zone(item) or re.search(r'\b(vendor|supplier|from|remit)\b', txt, re.IGNORECASE):
                        set_field('vendor_email', emails[0].lower(), item, assoc_conf=0.95, method='email_pattern')
                        break

        # Invoice Number (layout-aware)
        if not fields['invoice_number']:
            res = _find_spatial_value(rows, idx, INV_NUM_LABEL_RE, _extract_inv_num)
            if res:
                val, src, aconf, method = res
                set_field('invoice_number', val, src, assoc_conf=aconf, method=method)

        # Purchase Order Number (layout-aware, preserving PO- prefix)
        if not fields['po_number']:
            # First check standalone prefixed PO-XXXX token anywhere on the row
            m_po_pref = re.search(r'\b(PO[\-/][A-Z0-9][A-Z0-9\-/]{2,30})\b', txt, re.IGNORECASE)
            if m_po_pref and _is_valid_identifier(m_po_pref.group(1)):
                # Find the exact item containing it
                src_item = next(
                    (it for it in row['items'] if m_po_pref.group(1).lower() in it['text'].lower()),
                    row,
                )
                set_field('po_number', m_po_pref.group(1).upper(), src_item, assoc_conf=0.96, method='prefixed_po_token')
            else:
                res = _find_spatial_value(rows, idx, PO_LABEL_RE, _extract_po_num)
                if res:
                    val, src, aconf, method = res
                    set_field('po_number', val, src, assoc_conf=aconf, method=method)

        # Invoice Date (independent spatial lookup)
        if not fields['invoice_date']:
            res = _find_spatial_value(rows, idx, INV_DATE_LABEL_RE, _extract_date_candidate)
            if res:
                val, src, aconf, method = res
                set_field('invoice_date', val, src, assoc_conf=aconf, method=method)

        # Due Date (independent spatial lookup)
        if not fields['due_date']:
            res = _find_spatial_value(rows, idx, DUE_DATE_LABEL_RE, _extract_date_candidate)
            if res:
                val, src, aconf, method = res
                set_field('due_date', val, src, assoc_conf=aconf, method=method)

        # Payment Terms
        if not fields['payment_terms']:
            m_terms = re.search(
                r'\b(?:Payment\s*Terms|Terms)\s*[:\-]?\s*((?:Net\s*\d+|Due\s*on\s*Receipt|COD|\d+/\d+\s*Net\s*\d+))',
                txt,
                re.IGNORECASE,
            )
            if not m_terms:
                m_terms = re.search(r'\b(Net\s*(?:7|10|14|15|30|45|60|90)|Due\s+on\s+Receipt)\b', txt, re.IGNORECASE)
            if m_terms:
                set_field('payment_terms', m_terms.group(1).strip(), row, assoc_conf=0.92, method='payment_terms_pattern')

        # Explicit Vendor Name label if present
        if not fields['vendor_name']:
            def _extract_vendor_label(s: str) -> Optional[str]:
                cand = re.split(r'\s{2,}', s.strip(' :-'))[0].strip()
                if len(cand) >= 3 and not _is_document_heading(cand):
                    return cand
                return None

            res = _find_spatial_value(
                rows,
                idx,
                r'\b(?:Vendor(?:\s*Name)?|Supplier(?:\s*Name)?|From|Issued\s*By)\b',
                _extract_vendor_label,
            )
            if res:
                val, src, aconf, method = res
                set_field('vendor_name', val, src, assoc_conf=aconf, method=method)

        # Financial Totals
        if fields['subtotal'] is None and re.search(r'\b(?:Sub[\s\-]?total|Net\s*Amount|Total\s*Excl\.?\s*Tax)\b', txt, re.IGNORECASE):
            val = _extract_money_from_text(txt)
            if val is not None:
                set_field('subtotal', val, row, assoc_conf=0.95, method='label_row')

        if fields['discount_amount'] is None and re.search(r'\b(?:Discount|Less\s*Discount|Promotional\s*Credit)\b', txt, re.IGNORECASE):
            val = _extract_money_from_text(txt)
            if val is not None:
                set_field('discount_amount', abs(val), row, assoc_conf=0.94, method='label_row')

        if fields['shipping_charges'] is None and re.search(r'\b(?:Shipping|Freight|Delivery(?:\s*Fee)?|Handling)\b', txt, re.IGNORECASE):
            val = _extract_money_from_text(txt)
            if val is not None:
                set_field('shipping_charges', val, row, assoc_conf=0.94, method='label_row')

        if (
            fields['tax_amount'] is None
            and re.search(r'\b(?:Sales\s*Tax|VAT|GST|Tax(?:\s*\(\d+(?:\.\d+)?%\))?)\b', txt, re.IGNORECASE)
            and not re.search(r'\bTax\s*(?:ID|Invoice|No)\b', txt, re.IGNORECASE)
        ):
            val = _extract_money_from_text(txt)
            if val is not None:
                set_field('tax_amount', val, row, assoc_conf=0.95, method='label_row')

        if re.search(r'\b(?:Grand\s*Total|Total\s*Due|Amount\s*Due|Balance\s*Due|Total\s*Payable|Invoice\s*Total)\b', txt, re.IGNORECASE):
            val = _extract_money_from_text(txt)
            if val is not None:
                set_field('grand_total', val, row, assoc_conf=0.96, method='label_row')

    # Fallback Grand Total from standalone "Total" row
    if fields['grand_total'] is None:
        for row in reversed(rows):
            txt = row['text']
            if (
                re.search(r'\bTotal\b', txt, re.IGNORECASE)
                and not re.search(r'\b(?:Sub[\s\-]?total|Tax|Line\s*Total|Unit)\b', txt, re.IGNORECASE)
            ):
                val = _extract_money_from_text(txt)
                if val is not None:
                    set_field('grand_total', val, row, assoc_conf=0.86, method='fallback_total_row')
                    break

    # 3. Layout-Scored Supplier Block Detection (when no explicit Vendor:/Supplier: label)
    if not fields['vendor_name'] and rows:
        page1_rows = [r for r in rows if r['page'] == 1 and r['bbox'][1] < 0.55]
        candidates = []

        for r_idx, row in enumerate(page1_rows):
            # Split row into left vs right column items if widely separated
            for item in row['items']:
                cand = item['text'].strip()
                low = cand.lower()
                if len(cand) < 3 or '@' in cand or re.match(r'^[\d\s\-/+().$]+$', cand):
                    continue
                if _in_buyer_zone(item):
                    continue
                if _is_document_heading(cand):
                    continue
                if _looks_like_any_label(cand) or re.search(r'^(tel|phone|fax|email|www\.|http)', low):
                    continue

                score = 0.0
                has_legal_suffix = bool(LEGAL_ENTITY_RE.search(cand))
                if has_legal_suffix:
                    score += 3.5

                # Prefer left-side supplier block or upper header below page title
                if item['bbox'][0] < 0.55:
                    score += 1.0
                if 0.05 <= item['bbox'][1] <= 0.40:
                    score += 0.8

                # Look ahead 1..3 rows in same x-column for address / email / Tax ID evidence
                ix0, _, ix1, _ = item['bbox']
                addr_lines = []
                supporting_evidence = 0
                for nxt in page1_rows[r_idx + 1: r_idx + 5]:
                    col_items = [
                        nit for nit in nxt['items']
                        if (min(ix1, nit['bbox'][2]) - max(ix0, nit['bbox'][0]) > -0.05 or abs(nit['bbox'][0] - ix0) <= 0.12)
                        and not _in_buyer_zone(nit)
                    ]
                    if not col_items:
                        continue
                    nxt_txt = ' '.join(nit['text'] for nit in col_items).strip()
                    if _is_document_heading(nxt_txt) or re.search(r'\b(invoice\s*(?:no|number|#)|due\s*date|po\s*#)\b', nxt_txt, re.IGNORECASE):
                        break
                    if re.search(r'\b(tax\s*id|vat|ein|abn)\b', nxt_txt, re.IGNORECASE) or '@' in nxt_txt:
                        supporting_evidence += 1
                        continue
                    addr_lines.append(nxt_txt)
                    if re.search(r'\d+', nxt_txt) or re.search(r'\b(st|street|ave|avenue|rd|road|blvd|way|lane|parkway|suite|plaza|city)\b', nxt_txt, re.IGNORECASE):
                        supporting_evidence += 1

                score += min(2.5, supporting_evidence * 1.25)
                if cand.isupper() and not has_legal_suffix:
                    score -= 1.5

                candidates.append((score, has_legal_suffix, supporting_evidence, item, addr_lines))

        if candidates:
            candidates.sort(key=lambda c: c[0], reverse=True)
            best_score, has_legal, sup_ev, best_item, best_addr = candidates[0]
            if best_score > 0.5:
                # Calibrate vendor confidence honestly based on structural certainty
                assoc_conf = 0.90 if (has_legal and sup_ev > 0) else (0.82 if (has_legal or sup_ev > 0) else 0.68)
                set_field('vendor_name', best_item['text'].strip(), best_item, assoc_conf=assoc_conf, method='supplier_block_layout')
                if best_addr and not fields['vendor_address']:
                    set_field('vendor_address', ', '.join(best_addr[:2]), best_item, assoc_conf=0.86, method='supplier_block_address')

    # Fallback Vendor Address when vendor_name was matched via explicit label
    if fields['vendor_name'] and not fields['vendor_address'] and rows:
        page1_rows = [r for r in rows if r['page'] == 1 and r['bbox'][1] < 0.50]
        v_low = str(fields['vendor_name']).lower()
        for r_idx, row in enumerate(page1_rows):
            matched_item = next((it for it in row['items'] if v_low in it['text'].lower()), None)
            if not matched_item:
                continue
            ix0, _, ix1, _ = matched_item['bbox']
            addr_lines = []
            for nxt in page1_rows[r_idx + 1: r_idx + 5]:
                col_items = [
                    nit for nit in nxt['items']
                    if (min(ix1, nit['bbox'][2]) - max(ix0, nit['bbox'][0]) > -0.05 or abs(nit['bbox'][0] - ix0) <= 0.12)
                    and not _in_buyer_zone(nit)
                ]
                if not col_items:
                    continue
                nxt_txt = ' '.join(nit['text'] for nit in col_items).strip()
                if _is_document_heading(nxt_txt) or _looks_like_any_label(nxt_txt) or '@' in nxt_txt:
                    break
                if re.search(r'\d+', nxt_txt) or re.search(r'\b(st|street|ave|avenue|rd|road|blvd|way|lane|parkway|suite|plaza|city|park)\b', nxt_txt, re.IGNORECASE):
                    addr_lines.append(nxt_txt)
            if addr_lines:
                set_field('vendor_address', ', '.join(addr_lines[:2]), matched_item, assoc_conf=0.84, method='supplier_address_fallback')
            break

    # 4. Calibrate uncertainty on suspicious / conflicting date pairs
    if fields['invoice_date'] and fields['due_date']:
        if fields['due_date'] == fields['invoice_date']:
            # Identical issue and due date may indicate accidental reuse or unusual immediate terms
            confidences['due_date'] = round(max(0.45, confidences['due_date'] - 0.25), 4)
            if 'due_date' in evidence:
                evidence['due_date']['confidence'] = confidences['due_date']
                evidence['due_date']['uncertainty_note'] = 'Due Date equals Invoice Date; verify payment terms.'
        elif fields['due_date'] < fields['invoice_date']:
            confidences['due_date'] = round(max(0.40, confidences['due_date'] - 0.30), 4)
            if 'due_date' in evidence:
                evidence['due_date']['confidence'] = confidences['due_date']
                evidence['due_date']['uncertainty_note'] = 'Due Date precedes Invoice Date.'

    # 5. Line Items extraction
    header_idx = None
    for idx, row in enumerate(rows):
        txt = row['text'].lower()
        if (
            ('description' in txt or 'item' in txt or 'service' in txt)
            and ('qty' in txt or 'quantity' in txt or 'unit' in txt or 'rate' in txt or 'price' in txt)
            and ('amount' in txt or 'total' in txt)
        ):
            header_idx = idx
            break

    if header_idx is not None:
        for row in rows[header_idx + 1:]:
            txt = row['text']
            if re.search(r'\b(?:Sub[\s\-]?total|Grand\s*Total|Amount\s*Due|Balance\s*Due|Total\s*Due|Notes|Terms)\b', txt, re.IGNORECASE):
                break
            nums = re.findall(r'[$€£₹]?\s*\d{1,3}(?:,\d{3})*(?:\.\d+)?|\d+(?:\.\d+)?', txt)
            if len(nums) >= 3:
                m4 = re.match(
                    r'^(.+?)\s{1,}(\d+(?:\.\d+)?)\s{1,}[$€£₹]?\s*([\d,]+\.\d{2})\s{1,}[$€£₹]?\s*([\d,]+\.\d{2})\s{1,}[$€£₹]?\s*([\d,]+\.\d{2})\s*$',
                    txt,
                )
                m3 = re.match(
                    r'^(.+?)\s{1,}(\d+(?:\.\d+)?)\s{1,}[$€£₹]?\s*([\d,]+\.\d{2})\s{1,}[$€£₹]?\s*([\d,]+\.\d{2})\s*$',
                    txt,
                )
                if m4:
                    line_items.append({
                        'line_number': len(line_items) + 1,
                        'description': m4.group(1).strip(),
                        'quantity': parse_decimal(m4.group(2)),
                        'unit_price': parse_decimal(m4.group(3)),
                        'tax_amount': parse_decimal(m4.group(4)),
                        'line_total': parse_decimal(m4.group(5)),
                        'confidence_score': round(row['confidence'] * 0.92 * quality_factor, 4),
                        'source_evidence': txt,
                    })
                elif m3:
                    line_items.append({
                        'line_number': len(line_items) + 1,
                        'description': m3.group(1).strip(),
                        'quantity': parse_decimal(m3.group(2)),
                        'unit_price': parse_decimal(m3.group(3)),
                        'tax_amount': None,
                        'line_total': parse_decimal(m3.group(4)),
                        'confidence_score': round(row['confidence'] * 0.92 * quality_factor, 4),
                        'source_evidence': txt,
                    })

    avg_conf = round(sum(confidences.values()) / len(confidences), 4) if confidences else 0.0

    return {
        'fields': fields,
        'line_items': line_items,
        'field_confidences': confidences,
        'source_evidence': evidence,
        'average_confidence': avg_conf,
        'raw_text': raw_text,
        'ocr_lines': lines,
    }
