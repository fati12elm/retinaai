# Reproduction technique du prétraitement RetinaAI

## Périmètre au 24 décembre 2026

L’implémentation originale est intégrée. L’identité des pixels reste partielle sur le Mac. Les mesures ci-dessous concernent une reproduction technique interne. Aucune validation clinique, mesure de calibration ou démonstration de généralisation ne s’en déduit.

## Provenance et contrôles

La fonction resize_with_padding de src/master512.py est la copie octet pour octet du module privé. Son arbre syntaxique est identique à celui de la cellule 6 (indice 5) de 02-split-preprocessing-aptos2019.ipynb. Les empreintes concordent avec master512_provenance.json.

| Élément | SHA-256 |
|---|---|
| Notebook de préparation | 5bead9bb56ca341a9027e21b1be6bb6cfd6dc1973c5fc7fd480db2ff39ee7136 |
| Module copié | 64c51675fb03342046fa01133d9732fe39d77a849c564d428a19c167e2bf5242 |
| split_manifest.csv déclaré par la préparation et le rapport | 90e3efbd95517c59fc0f053c4a77cf28abd42902ba0e773cc7b66d95802b917d |
| ZIP local vérifié | ec24263487e084fdf23fc6e2982d7ccb0e6cf5fb99753e86c7910031cb99976d |
| ZIP indiqué dans la sortie sauvegardée de 02-validate-original-masters-aptos2019.ipynb | 46d16531e45c116783091c13cca9d81e387e945cc52c9b8986cbc7a4cbd7d8ee |

**La correspondance binaire des deux ZIP n’est pas établie.** Une différence d’horodatage ZIP est possible mais non démontrée. Pour la lever, récupérer le ZIP de la version sauvegardée, vérifier son empreinte puis comparer les noms et les SHA-256 des 19 contenus. Aucun remplacement automatique. Les contrôles locaux portent sur l’archive ec242634.

Les 19 entrées ont passé les contrôles CRC, taille, unicité, liste de chemins autorisés et absence de liens avant écriture dans un répertoire neuf. Les 16 PNG couvrent cinq classes (3, 3, 3, 3, 4). Chaque empreinte de fichier est vérifiée avec le manifeste du ZIP. L’empreinte indépendante de 01 dans source_test_manifest.csv est calculée sur la représentation de la taille puis les octets RGB. Les 16 concordent. Les identifiants, groupes, annotations et empreintes des masters sont recoupés avec les références locales. Le manifeste de test constitue un extrait du manifeste de partition complet.

Les 527 lignes distinctes de master512_validation.csv et le résumé concordent avec les 525 groupes. **Kaggle, OpenCV 4.14.0** rapporte 527/527 masters identiques, maximum et moyenne nuls. Ce résultat vient du rapport archivé. Seuls 16 originaux sont disponibles pour la reconstruction locale.

## Chemin de production commun

1. FastAPI et Streamlit appellent src.engine.decode. La validation Pillow contrôle formats, dimensions, animation, intégrité et décodage complet. Limites de 15 Mio, 32 à 8192 px par côté et 24 Mpx. Les images uniformes sont refusées.
2. OpenCV décode en mémoire en couleur BGR. Passage explicite en RGB pour l’application et retour BGR pour la fonction initiale. Échelle minimale des deux ratios, dimensions arrondies, INTER_AREA en réduction et INTER_CUBIC sinon, centrage entier sur canevas noir 512 × 512. Retour RGB.
3. RAW préserve les pixels. Redimensionnement bilinéaire anticrénelé à 224 × 224, ToTensor puis normalisation ImageNet avec moyennes (0,485 / 0,456 / 0,406) et écarts-types (0,229 / 0,224 / 0,225). Les masters fournis par les vérificateurs évitent la première étape de redimensionnement. Les exemples déjà préparés de 08 évitent les deux. Un fichier importé ne choisit jamais son statut d’archive selon ses dimensions.
4. Deux ResNet50 CPU FP32 indépendants, seuil binaire 0,5 et argmax des cinq scores raw_balanced. Grad-CAM cible la classe prédite sur layer4[-1]. Les cartes sont des attributions approximatives et les scores ne sont pas calibrés cliniquement.

## Résultats locaux

macOS ARM64, Python 3.11.18, PyTorch 2.15.0, torchvision 0.29.2, OpenCV 5.1.0. L’essai indépendant avec la roue macOS 4.14.0.94 dans .tools/cv414 donne les mêmes résultats individuels. La désactivation des optimisations OpenCV dans un processus de diagnostic a laissé les quatre écarts de pixels inchangés. La cause exacte reste inconnue.

| Comparaison | Résultat |
|---|---|
| imdecode de production et imread, 16 PNG | 16/16 identiques |
| Masters produits et archivés | 12/16 identiques, maximum 1, moyenne absolue globale 3,178914388 × 10⁻⁷ par composante sur 255 |
| Aperçus 224 et tenseurs | 15/16 identiques, écart maximal normalisé 0,0171247721 |
| Décisions des originaux et des masters sur Mac | 16/16 binaires, 16/16 multiclasses |
| Écarts maximaux de scores entre ces deux chemins | 6,0501043 × 10⁻⁷ et 9,9778175 × 10⁻⁵ |
| Grad-CAM normalisées entre ces chemins | 30/32 identiques, maxima 0,000491560 et 0,000531375 |
| Imports HTTP vers Uvicorn et client ASGI | 16/16 par chemin, scores, décisions, aperçu et PNG des cartes identiques au moteur sur les originaux |
| Originaux locaux et prédictions officielles de 07 | 16/16 et 15/16 décisions, écarts maximaux des scores 0,000197683 et 0,016874672 |

Une seule composante diffère d’une unité pour chacun des cas 71c1a3cdbe47, 5dc23e440de3, 63d217b059b6 et 3b232b394e4f. La moyenne absolue de chaque master concerné vaut 1/786432. Seul 63d217b059b6 garde un écart au niveau du tenseur. Aucun ajustement sur ces observations.

## Contrôle indépendant des 527 masters

Les 527 empreintes ont été vérifiées. Sur 1054 décisions comparées à 07, 1053 concordent. Écart maximal de score binaire 0,016054573, aucune décision divergente. Écart maximal multiclasses 0,035101961, une divergence. Ces maxima portent sur tout le test.

Pour f0098e9d4aee, annotation proliférante, 07 donne 0,50325763 pour proliférant et 0,49545535 pour sévère. Le Mac donne respectivement 0,48775843 et 0,51094466. Le master reconstruit est identique et le tenseur local est le même dans les deux chemins. Les quatre écarts de pixels ne peuvent donc expliquer ce changement. Le matériel, la précision et les bibliothèques restent des hypothèses à comparer sur un même tenseur dans les deux environnements. Les résultats officiels restent inchangés.

## Reproduire depuis la racine

Utiliser le lot privé 02_test_masters512 avec ses deux manifestes manifest.csv et source_test_manifest.csv, les 527 images, puis le dossier 02_original_validation avec les trois fichiers de contrôle et originals. Les deux lots sont exclus du service conteneurisé.

```sh
.venv/bin/python -m pytest -q
.venv/bin/python -m src.verify_originals
.venv/bin/python -m src.verify_masters
# Avec le serveur local actif sur 8000
.venv/bin/python -m src.verify_originals --live
# Essai isolé facultatif sur le Mac
PYTHONPATH=.tools/cv414 .venv/bin/python -m src.verify_originals
```

Exécuter les commandes séparément. Les deux vérificateurs retournent actuellement 1. Le premier publie les écarts par cas et échoue en présence d’une différence de pixels, tenseurs, cartes, scores locaux, sorties API ou décisions. Le second retourne 1 pour une divergence de classe. Les tests de fonctionnement contrôlent séparément l’intégrité et la stabilité des chemins. Leurs succès ne signifient pas une reproduction numérique intégrale.
