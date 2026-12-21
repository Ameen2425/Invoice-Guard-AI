"""Base contract for modular invoice extraction providers."""
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Dict, List, Optional


@dataclass
class ExtractionResult:
    provider_name: str
    extraction_mode: str
    fields: Dict[str, Optional[object]] = field(default_factory=dict)
    line_items: List[dict] = field(default_factory=list)
    field_confidences: Dict[str, float] = field(default_factory=dict)
    source_evidence: Dict[str, dict] = field(default_factory=dict)
    average_confidence: float = 0.0
    image_quality_score: float = 100.0
    is_blurry: bool = False
    raw_text: str = ''
    ocr_lines: List[dict] = field(default_factory=list)
    page_count: int = 1
    processing_time_ms: int = 0
    error_message: str = ''
