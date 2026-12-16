import io
import os
import secrets
import warnings

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from PIL import Image, UnidentifiedImageError

from . import predictor
from .contracts import Analysis

app = FastAPI(title="Clean Streets · Image Model", version="0.1.0")
bearer = HTTPBearer(auto_error=False)
MAX_BYTES = 8 * 1024 * 1024
Image.MAX_IMAGE_PIXELS = 20_000_000


def authenticate(credentials: HTTPAuthorizationCredentials | None = Depends(bearer)):
    token = os.getenv("MODEL_SERVICE_TOKEN", "")
    if not token:
        raise HTTPException(503, "Model service token is not configured")
    if not credentials or not secrets.compare_digest(credentials.credentials, token):
        raise HTTPException(401, "Service authentication required")


@app.get("/health")
def health():
    return {"service": "clean-streets-model", "status": "running", "schemaVersion": "1"}


@app.get("/ready")
def ready():
    if predictor.load_classifier() is None:
        raise HTTPException(503, "Model not configured; analyses remain inconclusive")
    return {"ready": True}


async def decode(upload: UploadFile) -> Image.Image:
    if upload.content_type not in {"image/jpeg", "image/png", "image/webp"}:
        raise HTTPException(415, "JPEG, PNG or WebP required")
    data = await upload.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "Image exceeds 8 MiB")
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            image = Image.open(io.BytesIO(data))
            if image.format not in {"JPEG", "PNG", "WEBP"}:
                raise HTTPException(415, "Image format does not match an allowed format")
            image.load()
            return image.convert("RGB")
    except (
        UnidentifiedImageError,
        OSError,
        Image.DecompressionBombError,
        Image.DecompressionBombWarning,
    ):
        raise HTTPException(422, "Image could not be decoded") from None


@app.post("/v1/analyze", response_model=Analysis, dependencies=[Depends(authenticate)])
async def analyze(
    image: UploadFile = File(),
    task: str = Form("screening"),
    reference: UploadFile | None = File(None),
):
    if task not in {"screening", "cleanup_review"}:
        raise HTTPException(422, "Unknown analysis task")
    decoded = await decode(image)
    before = await decode(reference) if reference else None
    if task == "cleanup_review" and before is None:
        raise HTTPException(422, "Before-photo reference is required")
    # Keep CPU work off the ASGI event loop.
    from starlette.concurrency import run_in_threadpool

    return await run_in_threadpool(predictor.predict, decoded, task, before)
