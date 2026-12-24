import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles.css";

const root = document.getElementById("root");

if (!root) {
  throw new Error("The arcade root element is missing.");
}

// Cards, balls and chips print their numbers with the display face, so wait
// briefly for it. The arcade still opens if the font never arrives.
await Promise.race([
  Promise.all([
    document.fonts.load('32px "Bagel Fat One"'),
    document.fonts.load('600 16px "Gabarito Variable"'),
  ]).catch(() => undefined),
  new Promise((resolve) => setTimeout(resolve, 1500)),
]);

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
