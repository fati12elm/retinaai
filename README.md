# RetinaAI

**Intelligent Retinal Image Analysis**

RetinaAI is a bilingual React and FastAPI application with a separate Streamlit interface for exploring retinal fundus images. It runs two independent ResNet50 models on CPU, displays their class scores and lets the viewer compare Grad-CAM attributions. The evaluation dashboards read a fixed APTOS 2019 experiment bundle.

> Experimental AI analysis only. Results are not a medical diagnosis or a substitute for specialist consultation. There is no external clinical validation.

## React and FastAPI

See [the local launch guide, Chrome tests, screenshots and container instructions](docs/WEB.md). Use Python 3.11 and Node 24. Keep the private artifacts in the project root.

```sh
.venv/bin/python -m pip install -r backend/requirements-test.txt
frontend/npm-local.sh ci
frontend/npm-local.sh run build
.venv/bin/python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --no-access-log
```

Open http://127.0.0.1:8000/ or run `frontend/npm-local.sh run dev` in a second terminal for the development server at http://127.0.0.1:5173/. The instructions below also cover the original Streamlit interface.

## Features

- **Analyze** a still PNG or JPEG or choose an approved 224 px demonstration input. Preview the image presented to the networks.
- **Compare** the binary decision and five-stage classification, inspect all seven softmax scores and identify disagreement.
- **Explain** the predicted classes with unmasked heatmaps, adjustable overlays and a reference gallery.
- **Export** a plain-text, non-diagnostic summary without filenames or images. Save individual Grad-CAM maps and overlays as PNG.
- **Explore** validation rankings, learning curves, held-out performance, confusion matrices, bootstrap intervals and robustness under ten perturbations plus baseline.
- **Switch languages** between French and English. The scientific source figures retain their original embedded labels.

## Architecture

| Component | Responsibility |
|---|---|
| app.py, assets, locales | Navigation, product identity, bilingual interface |
| src/engine.py | Image validation, original OpenCV preprocessing, verified model cache, CPU inference and Grad-CAM |
| src/analysis.py, src/exports.py | Session state, interactive attribution, in-memory exports |
| src/results.py, src/ui.py | Plotly charts and experiment tables |
| src/data.py, src/integrity.py, src/runtime.sha256 | Release resources and integrity checks |
| src/preflight.py, src/benchmark.py | Startup verification and local CPU measurement |
| src/verify_masters.py | Independent audit of previously prepared test images |
| tests | Public checks and full integration tests with authorized data |

The stack uses Python 3.11, PyTorch, Torchvision, OpenCV, Pillow, NumPy, pandas, Plotly and Streamlit. The networks share a normalized input and do not consume each other's predictions. Binary classification uses a fixed threshold of 0.5. Five-class staging uses argmax in the order normal, mild, moderate, severe, proliferative.

## Quick start

An authorized runtime bundle is required. The repository intentionally excludes all weights, input images and experiment archives. No model is retrieved at startup. See [deployment and bundle layout](docs/DEPLOYMENT.md) before running.

From the project root, activate an existing Python 3.11 environment or create a fresh environment on a new machine. On Linux use the CPU installation order in the Dockerfile.

```sh
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m pip check
python -m src.preflight
python -m streamlit run app.py
```

On macOS ARM64, use `python -m pip install -r requirements-macos-arm64.lock` to reproduce the original Streamlit environment. Install backend/requirements-test.txt for FastAPI and the additional tests.

Open [RetinaAI locally](http://127.0.0.1:8501). Choose **Analyse rétinienne** or **Retinal analysis**, select an example and run both models. Open the explanation view to compare maps. Return to the analysis view to reset. The first inference includes model verification and loading before timing starts.

For a custom port with startup validation, use `PORT=8600 sh start.sh`. Local binding defaults to loopback. Restart after edits because file watching is disabled.

## Evaluation

APTOS 2019 supplied 3,662 labeled images. The fixed split after cleaning contains 2,452 training, 525 validation and 527 test images. Architecture and preprocessing were chosen on validation. The following results are from the locked internal test set of 525 groups.

| Metric | Binary | Five stages |
|---|---:|---:|
| Accuracy | 96.77% | 82.54% |
| Balanced accuracy | 96.69% | 68.02% |
| Precision | 98.77% | 69.16% macro |
| Recall | 94.49% | 68.02% macro |
| F1 | 96.58% | 68.23% macro |
| Specificity | 98.90% | — |
| ROC AUC | 0.9932 | — |
| Quadratic weighted kappa | — | 0.8913 |
| Mean absolute stage error | — | 0.2258 |

Source files include `artifacts/07_final_evaluation/final_models.json` and the associated reports. At strong Gaussian blur (σ = 3), binary and multiclass accuracy drop to 88.80% and 35.48%. Perturbations are synthetic and paired intervals are exploratory without multiple-comparison correction.

## Privacy and limitations

Use only anonymized images you are authorized to process. The browser sends uploads to the selected FastAPI or Streamlit server. On a remote deployment this means images leave the user's device. The application does not forward them to third-party analysis services or automatically save them to disk. Session data and exports reside in memory. Downloaded copies are controlled by the recipient.

Files must be still PNG or JPEG, at most 15 MiB and 24 million pixels, with each side between 32 and 8,192 pixels. File validation cannot establish that an image depicts a retina. Both interfaces use the original OpenCV resize and black padding to 512 × 512. Archived 224 px inputs bypass resizing. The archived Kaggle report records 527 identical masters out of 527. On macOS ARM64, 12 of 16 reconstructions were pixel-identical and all 32 local decisions agreed between originals and masters. One of 1,054 decisions from the full set of masters differed from the official results. See [reproducibility and archive provenance](docs/PREPROCESSING_VALIDATION.md).

Scores are uncalibrated. Grad-CAM is coarse visual attribution, not lesion segmentation. Patient-level independence is unverified. Recall is lower in severe and proliferative classes. No diagnostic or treatment decisions should be based on the output.

## Tests and deployment

```sh
python -m pip install -r backend/requirements-test.txt
python -m pytest -q tests/test_public.py
python -m pytest -q
python -m src.benchmark
docker build -t retinaai:local .
```

See [local validation results](docs/VALIDATION.md) for the scope and limitations of the checks. The complete test suite requires the full original experiment bundle. See [deployment](docs/DEPLOYMENT.md) for the read-only volume, health check, private CI and release checklist.

## Rights

No license is assigned here. Software, model weights, figures, and datasets may have distinct rights. Confirm authorization before redistribution, publication or public hosting.


## Application Demo

[Download the RetinaAI demonstration video (255 MB)](https://github.com/fati12elm/retinaai/releases/download/v1.0.0/RetinaAI_Demo.mov)

[View the official v1.0.0 release](https://github.com/fati12elm/retinaai/releases/tag/v1.0.0)
