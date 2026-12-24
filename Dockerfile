FROM python:3.11-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 HOME=/tmp STREAMLIT_SERVER_ADDRESS=0.0.0.0 PORT=8501 OMP_NUM_THREADS=2 MKL_NUM_THREADS=2
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
RUN grep -E '^torch(vision)?==' requirements.txt > /tmp/cpu.txt && \
    pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu -r /tmp/cpu.txt && \
    grep -v '^pytest==' requirements.txt > /tmp/runtime.txt && \
    pip install --no-cache-dir -r /tmp/runtime.txt && pip check
COPY app.py start.sh ./
COPY assets/ assets/
COPY src/ src/
COPY locales/ locales/
COPY .streamlit/ .streamlit/
USER 10001:10001
EXPOSE 8501
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 CMD python -c "import urllib.request,os;urllib.request.urlopen('http://127.0.0.1:'+os.environ['PORT']+'/_stcore/health',timeout=3)"
CMD ["sh","start.sh"]
