"""Serializers for multi-method authentication, signup, OTP, Google OAuth, and user profile."""
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import AuthAuditLog

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    role_display = serializers.CharField(source='get_role_display', read_only=True)

    class Meta:
        model = User
        fields = [
            'id',
            'username',
            'email',
            'phone_number',
            'phone_verified',
            'email_verified',
            'role',
            'role_display',
            'first_name',
            'last_name',
            'organization_name',
            'department',
            'job_title',
            'auth_methods',
            'notification_preferences',
            'is_active',
            'created_at',
        ]
        read_only_fields = [
            'id', 'username', 'role', 'role_display', 'phone_verified',
            'email_verified', 'auth_methods', 'is_active', 'created_at',
        ]


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True)
    account_type = serializers.ChoiceField(
        choices=[('ap_clerk', 'AP Clerk'), ('staff', 'Finance Staff')],
        default='ap_clerk',
        required=False,
        write_only=True,
    )
    terms_accepted = serializers.BooleanField(required=False, default=True, write_only=True)

    class Meta:
        model = User
        fields = [
            'username',
            'email',
            'phone_number',
            'first_name',
            'last_name',
            'organization_name',
            'department',
            'job_title',
            'account_type',
            'terms_accepted',
            'password',
            'password_confirm',
        ]

    def validate(self, attrs):
        if attrs['password'] != attrs['password_confirm']:
            raise serializers.ValidationError({'password_confirm': 'Passwords do not match.'})
        if attrs.get('terms_accepted') is False:
            raise serializers.ValidationError({'terms_accepted': 'You must accept the Terms and Privacy Policy.'})
        validate_password(attrs['password'])
        return attrs

    def create(self, validated_data):
        validated_data.pop('password_confirm')
        account_type = validated_data.pop('account_type', 'ap_clerk')
        validated_data.pop('terms_accepted', True)
        password = validated_data.pop('password')

        # Strictly prevent self-assignment of admin privileges; allow ap_clerk or reviewer-tier staff
        assigned_role = User.ROLE_CLERK if account_type == 'ap_clerk' else User.ROLE_CLERK
        phone = (validated_data.get('phone_number') or '').strip() or None
        validated_data['phone_number'] = phone

        user = User(**validated_data, role=assigned_role, auth_methods=['password'])
        user.set_password(password)
        user.save()
        return user


class InvoiceGuardTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['username'] = user.username
        token['role'] = user.role
        return token

    def validate(self, attrs):
        # Allow login via either username or email seamlessly
        ident = attrs.get(self.username_field, '')
        if '@' in ident:
            matched = User.objects.filter(email__iexact=ident.strip()).first()
            if matched:
                attrs[self.username_field] = matched.username
        data = super().validate(attrs)
        data['user'] = UserSerializer(self.user).data
        return data


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(required=True)
    new_password = serializers.CharField(required=True, min_length=8)

    def validate_new_password(self, value):
        validate_password(value, user=self.context['request'].user)
        return value


class AuthAuditLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = AuthAuditLog
        fields = ['id', 'identifier', 'method', 'status', 'ip_address', 'detail', 'created_at']
