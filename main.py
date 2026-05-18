import logging
import os

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

os.makedirs("/applogs", exist_ok=True)
logging.basicConfig(
    filename="/applogs/app.logs",
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(message)s",
)
log = logging.getLogger(__name__)

app = FastAPI()


@app.get("/health")
def health():
    log.info("health check")
    return {"status": "ok"}


app.mount("/", StaticFiles(directory="static", html=True), name="static")
