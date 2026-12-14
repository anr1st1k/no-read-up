"""Run the API using the PORT value loaded from .env."""

import uvicorn

from backend.app.config import PORT


if __name__ == "__main__":
    uvicorn.run("backend.app.main:app", host="0.0.0.0", port=PORT)
