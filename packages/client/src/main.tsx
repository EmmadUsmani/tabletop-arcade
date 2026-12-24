import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "@fontsource/lilita-one/latin-400.css";
import "@fontsource-variable/nunito/index.css";
import "./styles.css";
import "./flight.css";

const root = document.getElementById("root");

if (!root) {
  throw new Error("The arcade root element is missing.");
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
