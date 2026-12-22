"""Custom User, hashed OTP Challenge, and Authentication Audit Log models."""
from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    ROLE_ADMIN = 'admin'
    ROLE_CLERK = 'ap_clerk'
    ROLE_REVIEWER = 'reviewer'

    ROLE_CHOICES = [
        (ROLE_ADMIN, 'System Administrator'),
        (ROLE_CLERK, 'AP Clerk'),
        (ROLE_REVIEWER, 'Senior Reviewer'),
    ]

    email = models.EmailField(unique=True)
    phone_number = models.CharField(max_length=32, unique=True, null=True, blank=True)
    phone_verified = models.BooleanField(default=False)
    email_verified = models.BooleanField(default=False)
    google_sub = models.CharField(max_length=128, unique=True, null=True, blank=True)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default=ROLE_CLERK)
    organization_name = models.CharField(max_length=160, blank=True, default='City Council Finance')
    department = models.CharField(max_length=120, blank=True, default='City Council Accounts Payable')
    job_title = models.CharField(max_length=120, blank=True, default='Accounts Payable Officer')
    auth_methods = models.JSONField(default=list, blank=True)
    notification_preferences = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'ig_users'
        ordering = ['id']

    def add_auth_method(self, method: str):
        methods = list(self.auth_methods or [])
        if method not in methods:
            methods.append(method)
            self.auth_methods = methods
            self.save(update_fields=['auth_methods', 'updated_at'])

    def __str__(self):
        return f'{self.username} ({self.get_role_display()})'


class OTPChallenge(models.Model):
    CHANNEL_PHONE = 'phone'
    CHANNEL_EMAIL = 'email'

    CHANNEL_CHOICES = [
        (CHANNEL_PHONE, 'Phone SMS'),
        (CHANNEL_EMAIL, 'Email'),
    ]

    PURPOSE_LOGIN = 'login'
    PURPOSE_SIGNUP = 'signup'
    PURPOSE_VERIFY = 'verify_contact'
    PURPOSE_RESET = 'password_reset'

    PURPOSE_CHOICES = [
        (PURPOSE_LOGIN, 'Login'),
        (PURPOSE_SIGNUP, 'Signup Verification'),
        (PURPOSE_VERIFY, 'Contact Verification'),
        (PURPOSE_RESET, 'Password Reset'),
    ]

    channel = models.CharField(max_length=12, choices=CHANNEL_CHOICES)
    purpose = models.CharField(max_length=24, choices=PURPOSE_CHOICES, default=PURPOSE_LOGIN)
    target = models.CharField(max_length=254, db_index=True)
    otp_hash = models.CharField(max_length=128)
    expires_at = models.DateTimeField(db_index=True)
    attempts = models.PositiveSmallIntegerField(default=0)
    max_attempts = models.PositiveSmallIntegerField(default=5)
    resend_count = models.PositiveSmallIntegerField(default=1)
    is_consumed = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'ig_otp_challenges'
        ordering = ['-created_at', '-id']
        indexes = [
            models.Index(fields=['channel', 'target', 'is_consumed'], name='idx_otp_chan_target'),
        ]


class AuthAuditLog(models.Model):
    STATUS_SUCCESS = 'success'
    STATUS_FAILED = 'failed'
    STATUS_BLOCKED = 'blocked'

    user = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name='auth_logs')
    identifier = models.CharField(max_length=254)
    method = models.CharField(max_length=32, db_index=True)
    status = models.CharField(max_length=16, default=STATUS_SUCCESS)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    detail = models.CharField(max_length=255, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = 'ig_auth_audit_logs'
        ordering = ['-created_at', '-id']
