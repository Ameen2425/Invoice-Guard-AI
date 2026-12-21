"""Custom User model for city council Accounts Payable staff."""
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
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default=ROLE_CLERK)
    department = models.CharField(max_length=120, blank=True, default='City Council Accounts Payable')
    job_title = models.CharField(max_length=120, blank=True, default='Accounts Payable Officer')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'ig_users'
        ordering = ['id']

    def __str__(self):
        return f'{self.username} ({self.get_role_display()})'
