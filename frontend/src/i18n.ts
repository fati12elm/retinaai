import { createContext, useContext } from "react";
import fr from "../../locales/fr.json";
import en from "../../locales/en.json";
export type Lang = "fr" | "en";
export const Language = createContext<Lang>("fr");
const extra: Record<string, [string, string]> = {
  nav: [
    "Accueil;Analyse;Explicabilité;Comparaison;Performances;Robustesse;À propos",
    "Home;Analysis;Explainability;Comparison;Performance;Robustness;About",
  ],
  title: ["Une nouvelle perspective sur", "A new perspective on"],
  accent: ["l'analyse rétinienne", "retinal analysis"],
  intro: [
    "Explorez un fond d’œil avec deux modèles d’IA. Détectez les signes de rétinopathie diabétique, estimez le stade et visualisez les régions qui influencent les prédictions.",
    "Explore a fundus image with two AI models. Detect signs of diabetic retinopathy, estimate its stage and see which regions influence the predictions.",
  ],
  begin: ["Commencer une analyse", "Start an analysis"],
  explore: ["Explorer les performances", "Explore performance"],
  originalView: ["Original", "Original"],
  works: ["Comment fonctionne RetinaAI ?", "How RetinaAI works"],
  disclaimer: [
    "RetinaAI fournit une analyse expérimentale basée sur des modèles d'intelligence artificielle. Les résultats ne constituent pas un diagnostic médical.",
    "RetinaAI provides experimental AI-based analysis. Results are not a medical diagnosis.",
  ],
  terms: ["Conditions d’utilisation", "Terms of use"],
  privacy: ["Confidentialité et transparence", "Privacy and transparency"],
  overview: ["Résultats de référence", "Benchmark results"],
  source: ["Test APTOS 2019 · 527 images", "APTOS 2019 test · 527 images"],
  captions: [
    "Exactitude binaire;Aire sous la courbe ROC;Exactitude multiclasses;Kappa quadratique",
    "Binary accuracy;ROC area;Multiclass accuracy;Quadratic kappa",
  ],
  theme: ["Changer de thème", "Switch theme"],
  language: ["English", "Français"],
  menu: ["Menu", "Menu"],
  close: ["Fermer", "Close"],
  more: ["Découvrir", "Explore"],
  analysis: ["Analyse rétinienne", "Retinal analysis"],
  analysisText: [
    "Importez un fond d’œil ou explorez un exemple APTOS.",
    "Upload a fundus image or explore an APTOS example.",
  ],
  imaging: ["Imagerie rétinienne", "Retinal imaging"],
  results: ["Résultats IA", "AI results"],
  chooseDemo: ["Exemples APTOS", "APTOS samples"],
  external: ["Image externe", "External image"],
  views: [
    "Original;Prétraitée;Grad-CAM;Superposition;Comparer",
    "Original;Preprocessed;Grad-CAM;Overlay;Compare",
  ],
  zoom: ["Zoom", "Zoom"],
  full: ["Plein écran", "Full screen"],
  split: ["Séparation avant / après", "Before / after split"],
  active: ["Activation normalisée", "Normalized activation"],
  detection: ["Détection binaire", "Binary detection"],
  staging: ["Classification du stade", "Stage classification"],
  score: ["Score du modèle", "Model score"],
  scoreRD: ["Score de présence de RD", "DR presence score"],
  probs: ["Distribution des scores", "Score distribution"],
  timing: ["Temps d’inférence", "Inference time"],
  tech: ["Informations de l’image", "Image information"],
  processing: ["Inférence", "Inference"],
  read: ["Comprendre les résultats", "Understanding the results"],
  history: ["Historique de session", "Session history"],
  clear: ["Effacer la session", "Clear session"],
  resetZoom: ["Réinitialiser le zoom", "Reset zoom"],
  action: ["Consulter Grad-CAM", "View Grad-CAM"],
  limitsLink: ["Limites du système", "System limitations"],
  note: [
    "Scores softmax non calibrés. Ils ne mesurent pas le risque clinique.",
    "Uncalibrated softmax scores. They do not measure clinical risk.",
  ],
  explain: [
    "Le premier modèle distingue absence et présence de rétinopathie avec un seuil de 0,5. Le second retient le stade au score le plus élevé parmi cinq classes.",
    "The first model detects retinopathy at a threshold of 0.5. The second selects the highest scoring of five stages.",
  ],
  origin: ["Source", "Source"],
  dims: ["Dimensions", "Dimensions"],
  resolution: ["Entrée du réseau", "Network input"],
  mode: ["Calcul", "Compute"],
  summaryLabel: ["Télécharger la synthèse", "Download summary"],
  emptyAnalysis: [
    "Choisissez un exemple ou importez une image pour afficher les scores.",
    "Choose a sample or upload an image to see scores.",
  ],
  selected: ["Retenu", "Selected"],
  retry: ["Réessayer", "Try again"],
  busy: [
    "Service occupé. Réessayez dans un instant.",
    "Service busy. Please try again shortly.",
  ],
  ranking: ["Classement des architectures", "Architecture ranking"],
  modelCompare: ["Comparer les modèles", "Compare models"],
  imgCompare: ["Comparaison des attributions", "Attribution comparison"],
  ordinal: ["Erreurs ordinales", "Ordinal errors"],
  indicators: ["Indicateurs", "Metrics"],
  testData: ["Évaluation indépendante", "Held-out evaluation"],
  chart: ["Courbes ROC et précision-rappel", "ROC and precision-recall curves"],
  exposure: ["Effet des perturbations", "Effect of perturbations"],
  clean: ["Sans perturbation", "Unmodified"],
  change: ["Écart à la référence", "Difference from baseline"],
  normalized: ["Faible;Forte", "Low;High"],
  aboutTitle: ["À propos de RetinaAI", "About RetinaAI"],
  uploadNow: ["Importer et analyser", "Upload and analyze"],
  downloadImg: ["Télécharger le visuel", "Download image"],
  showAll: ["Tous les scénarios", "All scenarios"],
  focus: ["Image sélectionnée", "Selected image"],
  testAbout: [
    "Les chiffres ci-dessous décrivent le jeu de test, pas une analyse individuelle.",
    "These figures describe the test set, not an individual analysis.",
  ],
  startCam: ["Analyser un exemple", "Analyze a sample"],
  deleteSession: [
    "Les résultats restent en mémoire dans cet onglet. Réinitialiser efface tout l’historique.",
    "Results remain in this tab’s memory. Reset clears all history.",
  ],
  testCount: ["Images de test", "Test images"],
  arch: ["Architecture", "Architecture"],
  serve: [
    "Service indisponible. Réessayez dans quelques instants.",
    "Service unavailable. Try again shortly.",
  ],
};
export function translate(lang: Lang, key: string) {
  const dict: Record<string, string> = lang === "fr" ? fr : en;
  return extra[key]?.[lang === "fr" ? 0 : 1] ?? dict[key] ?? key;
}
export function format(
  lang: Lang,
  x: number,
  percent = false,
  digits = percent ? 2 : 4,
) {
  return new Intl.NumberFormat(lang, {
    style: percent ? "percent" : "decimal",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(x);
}
export function useText() {
  const lang = useContext(Language);
  const t = (key: string) => translate(lang, key);
  return {
    lang,
    t,
    list: (key: string) => t(key).split(";"),
    pct: (x: number, d = 2) => format(lang, x, true, d),
    num: (x: number, d = 4) => format(lang, x, false, d),
  };
}
