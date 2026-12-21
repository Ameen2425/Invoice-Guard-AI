"""Base extraction provider abstract interface."""
from abc import ABC, abstractmethod
from . import ExtractionResult


class BaseExtractionProvider(ABC):
    provider_name: str = 'BaseProvider'
    extraction_mode: str = 'local_ocr'

    @abstractmethod
    def extract(self, file_path: str, mime_type: str, blur_threshold: float = 35.0) -> ExtractionResult:
        """Process an invoice document and return structured extraction metadata."""
