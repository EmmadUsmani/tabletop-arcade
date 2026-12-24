import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles.css";

const root = document.getElementById("root");

if (!root) {
  throw new Error("The arcade root element is missing.");
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

import "@fontsource/anton/latin-400.css";
import "@fontsource-variable/dm-sans/index.css";
import "./club.css";
