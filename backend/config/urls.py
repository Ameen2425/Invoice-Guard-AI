"""Root URL routing for InvoiceGuard AI."""
from django.contrib import admin
from django.urls import include, path
from django.http import JsonResponse


def health_check(_request):
    return JsonResponse({'status': 'ok', 'service': 'InvoiceGuard AI API'})


urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/health/', health_check, name='api-health'),
    path('api/auth/', include('accounts.urls')),
    path('api/vendors/', include('vendors.urls')),
    path('api/invoices/', include('invoices.urls')),
    path('api/validation/', include('validation.urls')),
    path('api/analytics/', include('analytics.urls')),
]
