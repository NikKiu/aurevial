FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    HOME=/home/user \
    XDG_CACHE_HOME=/tmp/.cache \
    YFINANCE_CACHE_DIR=/tmp/yfinance_cache \
    PORT=7860

RUN useradd -m -u 1000 user \
    && mkdir -p /app /tmp/yfinance_cache /tmp/.cache \
    && chown -R user:user /app /tmp/yfinance_cache /tmp/.cache

WORKDIR /app

COPY --chown=user:user requirements.txt .
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r requirements.txt

COPY --chown=user:user main.py ./
COPY --chown=user:user models ./models
COPY --chown=user:user services ./services

USER user

EXPOSE 7860

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "7860"]
