"""Factory selecting active extraction provider strictly from environment configuration."""
from django.conf import settings
from .base import BaseExtractionProvider
from .demo_provider import DemoExtractionProvider
from .llm_providers import GeminiExtractionProvider, OpenAIExtractionProvider
from .local_ocr import LocalOCRExtractionProvider


def get_extraction_provider() -> BaseExtractionProvider:
    mode = settings.EXTRACTION_MODE

    if mode == 'demo':
        return DemoExtractionProvider()
    if mode == 'gemini' and settings.GEMINI_API_KEY:
        return GeminiExtractionProvider()
    if mode == 'openai' and settings.OPENAI_API_KEY:
        return OpenAIExtractionProvider()
    if mode == 'auto':
        if settings.GEMINI_API_KEY:
            return GeminiExtractionProvider()
        if settings.OPENAI_API_KEY:
            return OpenAIExtractionProvider()
    return LocalOCRExtractionProvider()


def get_provider_status_summary() -> dict:
    provider = get_extraction_provider()
    return {
        'configured_mode': settings.EXTRACTION_MODE,
        'active_provider': provider.provider_name,
        'active_mode': provider.extraction_mode,
        'gemini_configured': bool(settings.GEMINI_API_KEY),
        'openai_configured': bool(settings.OPENAI_API_KEY),
    }
