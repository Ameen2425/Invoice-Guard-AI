from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    AdminUserListView,
    AdminUserRoleUpdateView,
    ChangePasswordView,
    ForgotPasswordView,
    LoginView,
    LogoutView,
    MeView,
    MyAuthHistoryView,
    RegisterView,
    ResetPasswordConfirmView,
)

urlpatterns = [
    path('login/', LoginView.as_view(), name='auth-login'),
    path('register/', RegisterView.as_view(), name='auth-register'),
    path('refresh/', TokenRefreshView.as_view(), name='auth-refresh'),
    path('logout/', LogoutView.as_view(), name='auth-logout'),
    path('me/', MeView.as_view(), name='auth-me'),
    path('profile/', MeView.as_view(), name='auth-profile'),
    path('change-password/', ChangePasswordView.as_view(), name='auth-change-password'),
    path('forgot-password/', ForgotPasswordView.as_view(), name='auth-forgot-password'),
    path('reset-password/', ResetPasswordConfirmView.as_view(), name='auth-reset-password'),
    path('history/', MyAuthHistoryView.as_view(), name='auth-history'),
    path('users/', AdminUserListView.as_view(), name='auth-user-list'),
    path('users/<int:pk>/', AdminUserRoleUpdateView.as_view(), name='auth-user-update'),
]
