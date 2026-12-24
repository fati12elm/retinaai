#!/bin/sh
set -eu
export STREAMLIT_SERVER_PORT="${PORT:-8501}"
export STREAMLIT_BROWSER_SERVER_ADDRESS="${STREAMLIT_BROWSER_SERVER_ADDRESS:-localhost}"
python -m src.preflight
exec python -m streamlit run app.py
