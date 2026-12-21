from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ('username', 'email', 'role', 'department', 'is_active', 'is_staff')
    fieldsets = BaseUserAdmin.fieldsets + (
        ('InvoiceGuard Profile', {'fields': ('role', 'department', 'job_title')}),
    )
