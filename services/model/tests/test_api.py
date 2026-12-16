import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.main import app
from app.predictor import load_classifier


@pytest.fixture()
def client(monkeypatch):
    monkeypatch.setenv("MODEL_SERVICE_TOKEN", "test-service-token")
    monkeypatch.setenv("MODEL_BACKEND", "unconfigured")
    load_classifier.cache_clear()
    return TestClient(app)


def photo():
    stream = io.BytesIO()
    Image.new("RGB", (12, 12), "green").save(stream, "JPEG")
    return ("photo.jpg", stream.getvalue(), "image/jpeg")


def test_missing_model_never_claims_safety(client):
    result = client.post(
        "/v1/analyze",
        headers={"Authorization": "Bearer test-service-token"},
        files={"image": photo()},
    )
    assert result.status_code == 200
    assert result.json()["outcome"] == "inconclusive"
    assert result.json()["source"] == "unconfigured"
    assert result.json()["confidence"] is None
    assert client.get("/ready").status_code == 503


def test_service_authentication(client):
    assert client.post("/v1/analyze", files={"image": photo()}).status_code == 401


def test_rejects_fake_image_and_requires_before_photo(client):
    headers = {"Authorization": "Bearer test-service-token"}
    assert (
        client.post(
            "/v1/analyze",
            headers=headers,
            files={"image": ("fake.jpg", b"not an image", "image/jpeg")},
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/v1/analyze",
            headers=headers,
            files={"image": photo()},
            data={"task": "cleanup_review"},
        ).status_code
        == 422
    )
