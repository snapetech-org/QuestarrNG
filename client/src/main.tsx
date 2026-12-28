import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import App from "./App";
import { applyInitialInterfaceLanguage } from "./lib/interface-locale";
import "./index.css";

// Render once the chosen catalog is in memory so English never flashes first.
void Promise.resolve(applyInitialInterfaceLanguage()).finally(() => {
  createRoot(document.getElementById("root")!).render(<App />);
});
