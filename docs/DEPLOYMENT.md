# RetinaAI · exploitation CPU

## Ressources attendues

Le répertoire artifacts reste hors du dépôt et de l’image. Utiliser une source de confiance privée, versionnée et montée en lecture seule dans /app/artifacts. Ne jamais autoriser un visiteur à écrire dans ce volume. Il contient des modules Python exécutables.

Le fichier src/runtime.sha256 répertorie les chemins et empreintes de 268 ressources d’exécution. Il comprend les figures, rapports, entrées et cartes archivées, la configuration finale ainsi que trois modules de calcul. Pour inspecter le lot depuis la racine sous macOS ou Linux avec shasum installé, utiliser

```sh
shasum -a 256 -c src/runtime.sha256
python -m src.preflight
```

Ajouter les deux fichiers suivants sous artifacts/07_final_evaluation/models. Le chargeur compare chaque empreinte au code et à final_models.json avant toute désérialisation.

| Fichier | SHA256 |
|---|---|
| resnet50_binary_best.pt | d6c493cde38a03d2cbeef3bf8c76b1f67ec2b8ca7766777a14995b40394a6cf0 |
| resnet50_multiclass_best.pt | 62a51d269d065fa8c0093bf25c6198e775e20ff0c366aa110841aac5d8832b76 |

Prévoir environ 180 Mio pour les deux poids. Pour un hébergement distant, conserver un lot immuable en stockage objet privé ou sur un volume persistant. Un processus de provisionnement indépendant, doté de droits de lecture minimaux, doit le matérialiser avant le démarrage du service. Ne jamais accepter une URL de poids saisie depuis l’interface. Conserver les anciennes versions pour le retour arrière. La suite complète nécessite aussi les archives intégrales des expériences 05 à 09.

## Exécution

Sur le poste de développement, activer .venv puis exécuter `PORT=8501 sh start.sh`. Le script contrôle les ressources, charge les deux modèles et calcule une paire de cartes avant de lancer Streamlit. Le contrôle initial se termine avant que le serveur conserve ses propres modèles en cache.

Depuis la racine, pour un essai isolé avec Docker Desktop ou Docker Engine sur Linux

```sh
.venv/bin/python -m src.stage_runtime
docker build -t retinaai:local .
docker run --rm --name retinaai-check --read-only --tmpfs /tmp:rw,nosuid,nodev,size=128m \
  --cap-drop=ALL --security-opt=no-new-privileges --memory=3g --cpus=2 \
  -e PORT=8600 -p 127.0.0.1:8600:8600 \
  -v "$PWD/.runtime:/app/artifacts:ro" retinaai:local
```

Depuis un deuxième terminal

```sh
curl -fsS http://127.0.0.1:8600/_stcore/health
docker inspect --format '{{.State.Health.Status}}' retinaai-check
docker stats --no-stream retinaai-check
docker stop retinaai-check
```

Le contrôle HTTP mesure la disponibilité du serveur. La vérification du moteur est effectuée par le contrôle préalable. Tester une analyse et ses cartes après chaque livraison. Le conteneur s’exécute avec l’utilisateur numérique 10001. Le volume doit être lisible par cet utilisateur. Le répertoire temporaire est en mémoire. Pour l’installation Linux manuelle, installer d’abord les deux paquets torch et torchvision épinglés depuis l’index CPU officiel comme dans Dockerfile. Le fichier requirements.txt fixe les versions directes. Archiver le digest de l’image validée pour reproduire exactement un déploiement.

## Variables et exploitation

| Variable | Valeur ou usage |
|---|---|
| PORT | Port HTTP fourni par l’hébergeur, 8501 par défaut avec start.sh |
| STREAMLIT_SERVER_ADDRESS | 127.0.0.1 en local, 0.0.0.0 dans le conteneur |
| STREAMLIT_SERVER_COOKIE_SECRET | Secret aléatoire injecté à l’exécution par le gestionnaire de secrets de l’hébergeur |
| OMP_NUM_THREADS, MKL_NUM_THREADS | Limite de parallélisme CPU, 2 dans le conteneur |

Ne publier ni secret ni fichier .env. Aucun jeton externe n’est nécessaire au moteur. Conserver CORS et XSRF. En production, terminer TLS sur un proxy compatible WebSocket, définir l’origine autorisée, limiter les requêtes, le débit, les connexions et la taille des corps HTTP. Désactiver les traces des corps, des fichiers, des paramètres sensibles et des captures de session. L’application n’implémente pas de contrôle d’accès autonome. Prévoir une authentification adaptée et une politique d’utilisation avant ouverture.

Les prédictions et les hooks sont sérialisés par processus. Les images et les cartes restent dans la session. Les aperçus ne créent pas de route média publique dédiée aux imports. Le délai configuré pour une session déconnectée est de 60 secondes, sans garantie d’effacement instantané. Les sessions actives peuvent conserver leurs données jusqu’à la réinitialisation. Utiliser une affinité de session en cas de réplication. Dimensionner la mémoire par processus et tester la charge concurrente, en particulier les images proches de 24 Mpx. Les limites de l’exemple Docker constituent un point de départ.

## CI et publication

Les événements push et pull_request exécutent la compilation et les tests publics sans ressources privées. La suite complète requiert un déclenchement manuel sur la branche par défaut, l’option full et un exécuteur isolé portant le label retinaai-isolated. Configurer l’environnement protégé retinaai-private-tests avec approbation, un environnement Python CPU sous /opt/retinaai/venv et le lot de confiance sous /opt/retinaai/artifacts en lecture seule. Réserver cet exécuteur éphémère aux révisions examinées dans un espace privé. Ne jamais exposer des ressources privées à du code de contribution non vérifié.

Avant diffusion, vérifier séparément les droits sur le code, les checkpoints, les figures et les images APTOS. Désactiver ou remplacer les exemples sans autorisation, documenter le traitement des données et la localisation du serveur, examiner les obligations applicables et vérifier le prétraitement. Prévoir tests de charge, analyse des dépendances, surveillance technique sans données personnelles et retour arrière. Aucun hébergement public n’est créé par ces fichiers.

## Contrôle des masters

Garder les deux dossiers 02 sur un poste de contrôle privé. Le lot .runtime contient uniquement les 268 ressources et deux checkpoints vérifiés. Les deux manifestes de test sont exigés par le job privé. Voir [le rapport](PREPROCESSING_VALIDATION.md) et [le conteneur FastAPI](WEB.md). Les références de test et les photographies originales ne sont pas requises en production.

## Environnement vérifié

Le fichier requirements-linux-arm64.lock conserve la sortie pip freeze de l’image CPU testée. Les deux roues avec suffixe +cpu proviennent de l’index CPU PyTorch. Cette capture Linux ne contient pas pytest. Le fichier requirements-macos-arm64.lock couvre l’environnement macOS de développement et les tests. Pour un déploiement derrière un proxy, régler STREAMLIT_BROWSER_SERVER_ADDRESS sur le nom d’hôte prévu et valider l’origine, les cookies et le port externe. Le script start.sh utilise localhost par défaut afin d’éviter une découverte d’adresse IP externe.
