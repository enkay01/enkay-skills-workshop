import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter"; // design-floor-disable-line S002 self-hosted @font-face ships in the imported stylesheet
import "@fontsource-variable/geist-mono";
import { App } from "./App";
import "./styles.css";

const container = document.getElementById("root");
if (!container) throw new Error("Missing #root");
createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
