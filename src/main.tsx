import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { AppProvider } from "./state/AppProvider";
import "./styles/global.css";

const container = document.getElementById("root");
if (!container) throw new Error("Root element missing");

// StrictMode is intentionally omitted: it double-invokes effects in development,
// which would fire two inference requests (and two download prompts) per scan.
createRoot(container).render(
  <BrowserRouter>
    <AppProvider>
      <App />
    </AppProvider>
  </BrowserRouter>
);
