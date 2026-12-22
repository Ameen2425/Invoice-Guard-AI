from django.urls import path
from .views import AnalyticsOverviewView, DashboardView, ReportExportView

urlpatterns = [
    path('dashboard/', DashboardView.as_view(), name='analytics-dashboard'),
    path('overview/', AnalyticsOverviewView.as_view(), name='analytics-overview'),
    path('export/', ReportExportView.as_view(), name='analytics-export'),
]
