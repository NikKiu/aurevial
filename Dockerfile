FROM python:3.11-slim

ENV ENVIRONMENT=production \
    LOG_LEVEL=INFO \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    HOME=/home/user \
    XDG_CACHE_HOME=/tmp/.cache \
    YFINANCE_CACHE_DIR=/tmp/yfinance_cache \
    PORT=7860

RUN useradd --create-home --uid 1000 --shell /usr/sbin/nologin user \
    && mkdir -p /app /tmp/yfinance_cache /tmp/.cache \
    && chown -R user:user /tmp/yfinance_cache /tmp/.cache

WORKDIR /app

COPY backend/requirements.txt .
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r requirements.txt

# Keep application source read-only for the runtime non-root user.
COPY backend/main.py ./
COPY backend/core ./core
COPY backend/models ./models
COPY backend/services ./services
RUN chmod -R a-w /app

USER user

EXPOSE 7860

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD python -c "import os, urllib.request; urllib.request.urlopen(f'http://127.0.0.1:{os.getenv(\"PORT\", \"7860\")}/health', timeout=3)" || exit 1

CMD ["sh", "-c", "exec uvicorn main:app --host 0.0.0.0 --port ${PORT:-7860} --no-server-header --proxy-headers"]
