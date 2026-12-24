# RetinaAI en local

Depuis la racine du projet, utiliser Python 3.11 et Node 24. Sur une nouvelle machine, installer npm et créer un environnement Python selon le README. Garder les dossiers privés 04 à 09 dans artifacts. Le script npm-local.sh utilise npm du système ou la copie locale disponible sur le Mac de développement.

```sh
.venv/bin/python -m pip install -r requirements.txt -r backend/requirements-test.txt
.venv/bin/python -m src.preflight
frontend/npm-local.sh ci
frontend/npm-local.sh run build
.venv/bin/python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --no-access-log
```

L’API sert le frontend compilé sur http://127.0.0.1:8000/ si dist existe au démarrage. Dans un second terminal, `frontend/npm-local.sh run dev` lance Vite sur http://127.0.0.1:5173/ et relaie /api vers le port 8000. Streamlit reste indépendant sur 8501.

## Contrôles

```sh
.venv/bin/python -m pytest -q
frontend/npm-local.sh test
frontend/npm-local.sh run chrome
```

Le dernier test requiert les deux serveurs et Google Chrome. Il ouvre un profil isolé et régénère les captures avec des exemples autorisés. Le mobile est simulé. Garder ces images privées jusqu’à vérification des droits de diffusion. La durée mesurée dans le panneau IA est celle de la prédiction, hors Grad-CAM et transfert.

| Vue | Ordinateur FR | Mobile EN sombre |
|---|---|---|
| home | [1440](screenshots/home.png) | [390](screenshots/home-mobile.png) |
| analysis | [1440](screenshots/analysis.png) | [390](screenshots/analysis-mobile.png) |
| explain | [1440](screenshots/explain.png) | [390](screenshots/explain-mobile.png) |
| compare | [1440](screenshots/compare.png) | [390](screenshots/compare-mobile.png) |
| performance | [1440](screenshots/performance.png) | [390](screenshots/performance-mobile.png) |
| robustness | [1440](screenshots/robustness.png) | [390](screenshots/robustness-mobile.png) |
| about | [1440](screenshots/about.png) | [390](screenshots/about-mobile.png) |

## Données

GET /api/health, /api/models, /api/comparison, /api/performance et /api/robustness servent les indicateurs. POST /api/predict ou /api/gradcam accepte soit ?demo= suivi d’un identifiant de /api/models, soit ?ext=png, jpg ou jpeg avec le fichier brut et son type MIME. Limite de 15 Mio. Utiliser uniquement des images anonymisées. Les deux modèles restent indépendants.

La vue Original d’une démonstration correspond à l’entrée 224 du notebook 08. Pour un import, elle présente le fichier local. Le comparateur aligne la vue prétraitée et sa superposition. L’export PNG du comparateur conserve la séparation et l’opacité sur la grille 224 entière, indépendamment du zoom. Les cartes représentent des activations relatives. Les figures archivées conservent leur langue initiale.

Les quatre dernières analyses restent en mémoire dans l’onglet. Réinitialiser vide cette liste. Seuls la langue et le thème sont mémorisés entre les sessions. Les exports téléchargés restent sous le contrôle de l’utilisateur.

Les deux interfaces utilisent la fonction originale OpenCV. Le [rapport de reproduction](PREPROCESSING_VALIDATION.md) distingue pixels, tenseurs, scores et import HTTP. Le statut local reste partiel.

## Conteneur local

Compiler le frontend avant la construction. Les modèles sont montés en lecture seule à l’exécution. Le port 8601 permet un test indépendant.

```sh
frontend/npm-local.sh run build
.venv/bin/python -m src.stage_runtime
docker build -f Dockerfile.web -t retinaai-web:local .
docker run --rm --read-only --tmpfs /tmp:rw,nosuid,nodev,size=128m --cap-drop=ALL --security-opt=no-new-privileges --memory=3g --cpus=2 -p 127.0.0.1:8601:8000 -v "$PWD/.runtime:/app/artifacts:ro" retinaai-web:local
```
