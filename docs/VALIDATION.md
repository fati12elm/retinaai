# Validation de la version locale · 24 décembre 2026

## Environnement

macOS ARM64, Python 3.11.18, PyTorch 2.15.0, Torchvision 0.29.2, OpenCV 5.1.0, CPU FP32. Environnement .venv conservé. pip check réussi. Le verrou macOS historique doit être complété par backend/requirements-test.txt.

## Résultats observés

| Vérification | Résultat |
|---|---|
| Suite Python avec dossiers privés | 65 réussites dont 47 historiques, 6 FastAPI et 12 contrôles supplémentaires |
| Frontend | 4 tests réussis, compilation et scénario Chrome réussis |
| Contrôles sans artefacts | Trois tests publics réussis, compilation Python réussie |
| Intégrité | 619 entrées des manifestes historiques, 268 ressources d’exécution et deux empreintes de checkpoints vérifiées |
| Décisions et scores FP32 | Dix entrées communes archivées, deux réseaux, 20 décisions identiques et scores cibles comparés à 0,00001 près |
| Attributions | 20 cartes Grad-CAM recalculées et comparées pixel par pixel aux matrices de référence, tolérance absolue de 0,0001 |
| Confidentialité | Deux sessions indépendantes dans AppTest, changement de langue, effacement du cas et contrôle de l’absence d’un marqueur synthétique dans les journaux Python capturés et la synthèse |
| Entrées | Vérifications de taille, format, extension incohérente, corruption, contenu uniforme, données ajoutées en fin de fichier et animation PNG |
| Navigation | Sept vues parcourues en français et en anglais dans Chrome et AppTest. Le choix des 37 figures reste couvert par les tests |
| Exports | Synthèse TXT et superposition PNG téléchargées dans Chrome sur un exemple archivé. PNG de 224 × 224 sans métadonnées. Les quatre exports graphiques sont aussi décodés par les tests |
| Identité publique | Contrôle automatisé des textes. Reconnaissance locale de texte sur les 37 figures sans occurrence des termes recherchés. Cette recherche n’exclut pas une erreur de reconnaissance |
| Disponibilité | Contrôle préalable du moteur réussi et réponse HTTP locale ok sur /_stcore/health |

## Ressources

Sur dix entrées archivées, la médiane du calcul des deux prédictions vaut 25,54 ms et celle des deux Grad-CAM vaut 27,96 ms. Pic de mémoire résidente du processus de mesure de 714,3 Mio. Les temps excluent le chargement des checkpoints, le décodage, le transport et le rendu de la page. Le pic inclut le chargement des poids. Ces observations concernent un processus isolé et une seule charge séquentielle. Elles ne dimensionnent pas un service partagé.

## Reproduction locale

```sh
.venv/bin/python -m pip check
shasum -a 256 -c src/runtime.sha256
.venv/bin/python -m src.preflight
.venv/bin/python -m pytest -q --tb=short
.venv/bin/python -m src.benchmark
```

Les métriques officielles restent inchangées. [Contrôles des originaux et des masters](PREPROCESSING_VALIDATION.md) effectués séparément. Aucune validation clinique, de charge publique ou réglementaire.

## Conteneur Linux ARM64

Construction locale de retinaai:local réussie sous Docker Desktop. Test sur 127.0.0.1:8600 avec PORT=8600, deux CPU, limite de 3 Gio, utilisateur 10001, système de fichiers et artefacts montés en lecture seule, espace temporaire en mémoire. Le contrôle du moteur réussit, le point de contrôle HTTP répond ok et Docker indique healthy. Les sept vues dans les deux langues, une analyse et les deux cartes ont été contrôlées par AppTest dans le conteneur. La suite pytest complète a été exécutée dans le venv macOS. GitHub Actions n’a pas été lancé à distance.

Sous ces contraintes Docker, sur dix entrées, médiane de 106,28 ms pour les deux prédictions et 110,04 ms pour les deux cartes. Pic du processus de mesure de 770,8 Mio. Ces chiffres incluent les effets de la virtualisation et ne permettent pas d’extrapoler un débit en production. Le conteneur temporaire a été arrêté. L’image reste locale.
