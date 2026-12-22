"""Role-Based Access Control (RBAC) permission classes for InvoiceGuard AI."""
from rest_framework.permissions import BasePermission


class IsAdminRole(BasePermission):
    """Restrict access to System Administrators."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.role == 'admin' or request.user.is_superuser)
        )


class IsReviewerOrAdmin(BasePermission):
    """Allow Senior Reviewers and System Administrators."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.role in ('reviewer', 'admin') or request.user.is_superuser)
        )
