from django.urls import path
from .views import ExceptionListView, ResolveExceptionView, ValidationConfigView

urlpatterns = [
    path('exceptions/', ExceptionListView.as_view(), name='exception-list'),
    path('exceptions/<int:pk>/resolve/', ResolveExceptionView.as_view(), name='exception-resolve'),
    path('config/', ValidationConfigView.as_view(), name='validation-config'),
]
