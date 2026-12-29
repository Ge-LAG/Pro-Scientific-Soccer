import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { startPwa } from "./pwa/index.js";
import "./fonts.css";
import "./styles.css";
import "./theme.css";

createRoot(document.getElementById("root")).render(<StrictMode><App /></StrictMode>);
startPwa();
// chargement réussi : on réarme le rechargement automatique après un futur déploiement
setTimeout(() => { try { sessionStorage.removeItem("ll.reloaded"); } catch { /* stockage indisponible */ } }, 10000);
