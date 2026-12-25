import { Toaster as Sonner } from "@/components/ui/sonner";
import { GrowOSProvider } from "@/lib/growos-context";
import Index from "./pages/Index.tsx";
import NotFound from "./pages/NotFound.tsx";

// One screen-based app at "/": no router, query client or tooltip provider (none were used),
// which keeps ~70 KB of JavaScript out of the first load. Unknown paths get Pages' 404.html;
// this fallback only shows if the app is ever served at another path.
// Lenient like the old router: "//", "/index.html" and a trailing slash all mean the app.
export const isAppPath = (p: string) => ["", "/index.html"].includes(p.replace(/\/{2,}/g, "/").replace(/\/+$/, ""));

const App = () => (
  <>
    <Sonner position="top-center" />
    <GrowOSProvider>{isAppPath(window.location.pathname) ? <Index /> : <NotFound />}</GrowOSProvider>
  </>
);

export default App;
