from typing import Literal

from pydantic import BaseModel, Field


class Analysis(BaseModel):
    schemaVersion: Literal["1"] = "1"
    task: Literal["screening", "cleanup_review"]
    outcome: Literal[
        "no_hazard_detected", "potential_hazard", "likely_cleaner", "litter_visible", "inconclusive"
    ]
    confidence: float | None = Field(default=None, ge=0, le=1)
    modelVersion: str | None = None
    source: Literal["model", "unconfigured"]
    explanation: str
