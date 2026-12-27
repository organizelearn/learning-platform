import { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { Toaster } from "sonner";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "@fontsource/ibm-plex-mono/400.css";
// Named here because the CSS of a part that is loaded later would not arrive by itself.
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import App from "./app";
import { useDark } from "./dark";

function Root() {
  const dark = useDark();
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
  return (
    <>
      <App />
      <Toaster position="bottom-center" theme={dark ? "dark" : "light"} toastOptions={{ classNames: { toast: "font-sans text-ui" } }} />
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Root />);
