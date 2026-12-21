"""Vendor normalization and lookup services shared across extraction & validation."""
import re
import unicodedata

LEGAL_SUFFIXES = {
    'ltd', 'limited', 'llc', 'inc', 'incorporated', 'corp', 'corporation',
    'co', 'company', 'plc', 'pty', 'gmbh', 'llp', 'lp', 'pc', 'pa', 'group',
}


def normalize_vendor_name(name: str | None) -> str:
    """Produce a canonical vendor identity key ignoring punctuation & legal suffixes."""
    if not name:
        return ''
    text = unicodedata.normalize('NFKD', str(name)).encode('ascii', 'ignore').decode('ascii')
    text = text.lower().replace('&', ' and ')
    text = re.sub(r'[^a-z0-9\s]', ' ', text)
    tokens = [tok for tok in text.split() if tok]
    while len(tokens) > 1 and tokens[-1] in LEGAL_SUFFIXES:
        tokens.pop()
    return ' '.join(tokens)


def normalize_tax_id(tax_id: str | None) -> str:
    """Canonicalize Tax ID / ABN / VAT / EIN by removing separators."""
    if not tax_id:
        return ''
    cleaned = re.sub(r'^(tax\s*id|vat|ein|abn|gst|tin)\s*[:#-]?\s*', '', str(tax_id).strip(), flags=re.IGNORECASE)
    return re.sub(r'[^A-Za-z0-9]', '', cleaned).upper()


def resolve_or_create_vendor(
    name: str | None,
    tax_id: str | None = None,
    email: str | None = None,
    address: str | None = None,
    phone: str | None = None,
):
    """Find matching vendor by normalized tax ID, normalized name, or email; create if needed."""
    from .models import Vendor

    clean_name = (name or '').strip()
    norm_name = normalize_vendor_name(clean_name)
    norm_tax = normalize_tax_id(tax_id)
    clean_email = (email or '').strip().lower()

    vendor = None
    if norm_tax:
        vendor = Vendor.objects.filter(normalized_tax_id=norm_tax).first()
    if vendor is None and norm_name:
        vendor = Vendor.objects.filter(normalized_name=norm_name).first()
    if vendor is None and clean_email:
        vendor = Vendor.objects.filter(email__iexact=clean_email).first()

    if vendor is not None:
        updated_fields = []
        if tax_id and not vendor.tax_id:
            vendor.tax_id = tax_id.strip()
            vendor.normalized_tax_id = norm_tax
            updated_fields.extend(['tax_id', 'normalized_tax_id'])
        if clean_email and not vendor.email:
            vendor.email = clean_email
            updated_fields.append('email')
        if address and not vendor.address:
            vendor.address = address.strip()
            updated_fields.append('address')
        if phone and not vendor.phone:
            vendor.phone = phone.strip()
            updated_fields.append('phone')
        if updated_fields:
            vendor.save(update_fields=updated_fields + ['updated_at'])
        return vendor

    if not clean_name:
        return None

    return Vendor.objects.create(
        name=clean_name[:255],
        normalized_name=norm_name[:255],
        tax_id=(tax_id or '').strip()[:64],
        normalized_tax_id=norm_tax[:64],
        email=clean_email[:254],
        phone=(phone or '').strip()[:50],
        address=(address or '').strip(),
    )
