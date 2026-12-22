"""Authentication views: Email/Username + Password Login, Signup, JWT Refresh/Logout, Password Reset & Profile."""
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from config.permissions import IsAdminRole
from .models import AuthAuditLog
from .providers import log_auth_event, send_password_reset_email
from .serializers import (
    AuthAuditLogSerializer,
    ChangePasswordSerializer,
    InvoiceGuardTokenObtainPairSerializer,
    RegisterSerializer,
    UserSerializer,
)

User = get_user_model()


class LoginRateThrottle(AnonRateThrottle):
    rate = '20/minute'


def _issue_jwt_payload(user: User) -> dict:
    refresh = RefreshToken.for_user(user)
    refresh['username'] = user.username
    refresh['role'] = user.role
    return {
        'access': str(refresh.access_token),
        'refresh': str(refresh),
        'user': UserSerializer(user).data,
    }


class LoginView(TokenObtainPairView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [LoginRateThrottle]
    serializer_class = InvoiceGuardTokenObtainPairSerializer

    def post(self, request, *args, **kwargs):
        ident = (request.data.get('username') or '').strip()
        try:
            resp = super().post(request, *args, **kwargs)
        except Exception:
            log_auth_event(ident, 'password', AuthAuditLog.STATUS_FAILED, request=request, detail='Invalid credentials')
            raise
        if resp.status_code == 200:
            u = User.objects.filter(username=resp.data['user']['username']).first()
            if u:
                u.add_auth_method('password')
            log_auth_event(ident, 'password', AuthAuditLog.STATUS_SUCCESS, user=u, request=request)
        return resp


class RegisterView(generics.CreateAPIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [LoginRateThrottle]
    serializer_class = RegisterSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        log_auth_event(user.email, 'signup', AuthAuditLog.STATUS_SUCCESS, user=user, request=request)
        return Response(_issue_jwt_payload(user), status=status.HTTP_201_CREATED)


class ForgotPasswordView(APIView):
    """Enumeration-safe password reset request using Django's built-in token generator."""
    permission_classes = [permissions.AllowAny]
    throttle_classes = [LoginRateThrottle]

    def post(self, request):
        email = (request.data.get('email') or '').strip().lower()
        if email:
            user = User.objects.filter(email__iexact=email, is_active=True).first()
            if user:
                send_password_reset_email(user)
                log_auth_event(email, 'password_reset_request', AuthAuditLog.STATUS_SUCCESS, user=user, request=request)
        return Response(
            {
                'detail': 'If an account matches that email address, a password reset link has been sent.',
            },
            status=status.HTTP_200_OK,
        )


class ResetPasswordConfirmView(APIView):
    """Verify uid + Django reset token and update password via Django password validators."""
    permission_classes = [permissions.AllowAny]
    throttle_classes = [LoginRateThrottle]

    def post(self, request):
        uid_b64 = (request.data.get('uid') or '').strip()
        token = (request.data.get('token') or '').strip()
        new_password = request.data.get('new_password') or ''

        if not uid_b64 or not token or not new_password:
            return Response(
                {'detail': 'Reset link parameters and new password are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            uid = force_str(urlsafe_base64_decode(uid_b64))
            user = User.objects.filter(pk=uid, is_active=True).first()
        except Exception:
            user = None

        if not user or not default_token_generator.check_token(user, token):
            return Response(
                {'detail': 'This password reset link is invalid or has expired.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            validate_password(new_password, user=user)
        except DjangoValidationError as exc:
            return Response({'new_password': list(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(new_password)
        user.save(update_fields=['password', 'updated_at'])
        user.add_auth_method('password')
        log_auth_event(user.email, 'password_reset_confirm', AuthAuditLog.STATUS_SUCCESS, user=user, request=request)
        return Response({'detail': 'Your password has been reset. You can now sign in.'}, status=status.HTTP_200_OK)


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        refresh_token = request.data.get('refresh')
        if not refresh_token:
            return Response({'detail': 'Refresh token is required.'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            token = RefreshToken(refresh_token)
            token.blacklist()
        except Exception:
            return Response({'detail': 'Invalid or expired refresh token.'}, status=status.HTTP_400_BAD_REQUEST)
        log_auth_event(request.user.username, 'logout', AuthAuditLog.STATUS_SUCCESS, user=request.user, request=request)
        return Response({'detail': 'Logged out successfully.'}, status=status.HTTP_200_OK)


class MeView(generics.RetrieveUpdateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = UserSerializer

    def get_object(self):
        return self.request.user


class ChangePasswordView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        user = request.user
        if not user.check_password(serializer.validated_data['old_password']):
            return Response(
                {'old_password': ['Current password is incorrect.']},
                status=status.HTTP_400_BAD_REQUEST,
            )
        user.set_password(serializer.validated_data['new_password'])
        user.save(update_fields=['password', 'updated_at'])
        user.add_auth_method('password')
        return Response({'detail': 'Password updated successfully.'}, status=status.HTTP_200_OK)


class MyAuthHistoryView(generics.ListAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = AuthAuditLogSerializer

    def get_queryset(self):
        return AuthAuditLog.objects.filter(user=self.request.user)[:25]


class AdminUserListView(generics.ListAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = UserSerializer
    queryset = User.objects.all().order_by('id')


class AdminUserRoleUpdateView(APIView):
    permission_classes = [IsAdminRole]

    def patch(self, request, pk):
        target = User.objects.filter(pk=pk).first()
        if not target:
            return Response({'detail': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)
        role = request.data.get('role')
        if role in dict(User.ROLE_CHOICES):
            target.role = role
        if 'is_active' in request.data:
            target.is_active = bool(request.data['is_active'])
        target.save(update_fields=['role', 'is_active', 'updated_at'])
        return Response(UserSerializer(target).data)
