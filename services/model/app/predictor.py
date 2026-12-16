"""Yannick's model boundary. The default never fabricates a prediction.

Replace/extend this adapter with your evaluated image model. API v1 stays stable.
Model artifacts and training photos are intentionally ignored by Git.
"""

import os
from functools import lru_cache

from PIL import Image

from .contracts import Analysis


@lru_cache(maxsize=1)
def load_classifier():
    if os.getenv("MODEL_BACKEND", "unconfigured") != "transformers":
        return None
    from transformers import pipeline

    model_path = os.getenv("MODEL_PATH")
    model_id = os.getenv("HF_MODEL_ID")
    revision = os.getenv("HF_MODEL_REVISION")
    if not model_path and not (model_id and revision):
        raise ValueError("Set MODEL_PATH or both HF_MODEL_ID and an immutable HF_MODEL_REVISION")
    return pipeline(
        "image-classification",
        model=model_path or model_id,
        revision=revision if not model_path else None,
        token=os.getenv("HF_TOKEN"),
        trust_remote_code=False,
    )


def predict(image: Image.Image, task: str, reference: Image.Image | None = None) -> Analysis:
    classifier = load_classifier()
    if classifier is None:
        return Analysis(
            task=task,
            outcome="inconclusive",
            source="unconfigured",
            explanation=(
                "Noch kein evaluiertes Bildmodell verbunden. Menschliche Prüfung erforderlich."
            ),
        )
    if task == "cleanup_review":
        # A single-image litter classifier does not verify a before/after change.
        # Yannick implements paired-image assessment here after evaluation.
        return Analysis(
            task=task,
            outcome="inconclusive",
            source="model",
            modelVersion=os.getenv("HF_MODEL_REVISION") or os.getenv("MODEL_PATH"),
            explanation="Vorher-/Nachher-Bewertung für dieses Modell noch nicht freigegeben.",
        )
    predictions = classifier(image)
    best = max(predictions, key=lambda row: row["score"])
    # Explicit, documented labels only. No guessing at generic model labels.
    outcomes = {"potential_hazard": "potential_hazard", "litter": "no_hazard_detected"}
    threshold = float(os.getenv("SCREENING_THRESHOLD", "0.95"))
    label = str(best["label"]).lower()
    outcome = outcomes.get(label, "inconclusive") if best["score"] >= threshold else "inconclusive"
    return Analysis(
        task=task,
        outcome=outcome,
        confidence=float(best["score"]),
        modelVersion=os.getenv("HF_MODEL_REVISION") or os.getenv("MODEL_PATH"),
        source="model",
        explanation=(
            "Modellhinweis; keine Garantie für Sicherheit oder eine abgeschlossene Sammlung."
        ),
    )
