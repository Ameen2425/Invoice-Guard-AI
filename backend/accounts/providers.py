"""Authentication audit logging and Django token-based password reset email service."""
import logging
from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode

from .models import AuthAuditLog

logger = logging.getLogger(__name__)


def send_password_reset_email(user) -> None:
    """Send a secure Django password-reset link using default_token_generator."""
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    reset_url = f'{settings.FRONTEND_BASE_URL}/reset-password?uid={uid}&token={token}'

    subject = 'InvoiceGuard AI — Password Reset Request'
    text_body = (
        f'Hello {user.first_name or user.username},\n\n'
        f'We received a request to reset your InvoiceGuard AI password.\n'
        f'Use the link below to set a new password:\n\n{reset_url}\n\n'
        f'If you did not request this change, you can safely ignore this email.'
    )
    html_body = f"""
    <div style="font-family:Inter,Arial,sans-serif;background:#F7F9FC;padding:32px 16px;color:#172B4D;">
      <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E6EAF0;border-radius:14px;padding:32px;">
        <div style="font-size:18px;font-weight:700;color:#4169E1;margin-bottom:8px;">InvoiceGuard AI</div>
        <h2 style="margin:0 0 12px;font-size:20px;color:#172B4D;">Reset your password</h2>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#667085;">
          Click the button below to choose a new password for your InvoiceGuard AI account.
        </p>
        <div style="margin-bottom:24px;">
          <a href="{reset_url}" style="display:inline-block;background:#4169E1;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:10px;">
            Reset Password
          </a>
        </div>
        <p style="margin:0;font-size:12px;line-height:1.5;color:#667085;">
          If you did not request a password reset, no action is needed and your password remains unchanged.
        </p>
      </div>
    </div>
    """

    backend = settings.EMAIL_BACKEND
    if 'smtp' in backend.lower() and (not settings.EMAIL_HOST_USER or not settings.EMAIL_HOST_PASSWORD):
        logger.warning('SMTP credentials not configured; password reset email skipped for user_id=%s', user.pk)
        return

    try:
        send_mail(
            subject,
            text_body,
            settings.DEFAULT_FROM_EMAIL,
            [user.email],
            html_message=html_body,
            fail_silently=False,
        )
    except Exception as exc:
        logger.exception('Failed sending password reset email for user_id=%s: %s', user.pk, exc)


def log_auth_event(identifier: str, method: str, status: str, user=None, request=None, detail: str = ''):
    ip = None
    if request is not None:
        xff = request.META.get('HTTP_X_FORWARDED_FOR')
        ip = xff.split(',')[0].strip() if xff else request.META.get('REMOTE_ADDR')
    AuthAuditLog.objects.create(
        user=user,
        identifier=(identifier or '')[:254],
        method=method[:32],
        status=status,
        ip_address=ip,
        detail=detail[:255],
    )
