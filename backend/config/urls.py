"""Root URL routing for InvoiceGuard AI (versioned /api/v1/ + backwards-compatible /api/)."""
from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path


def health_check(_request):
    return JsonResponse({'status': 'ok', 'service': 'InvoiceGuard AI API', 'version': 'v1'})


api_patterns = [
    path('health/', health_check, name='api-health'),
    path('auth/', include('accounts.urls')),
    path('vendors/', include('vendors.urls')),
    path('invoices/', include('invoices.urls')),
    path('validation/', include('validation.urls')),
    path('analytics/', include('analytics.urls')),
    path('risk/', include('risk_engine.urls')),
    path('procurement/', include('procurement.urls')),
    path('approvals/', include('approvals.urls')),
    path('audit/', include('audit.urls')),
    path('notifications/', include('notifications.urls')),
]

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/v1/', include(api_patterns)),
    path('api/', include(api_patterns)),
]
