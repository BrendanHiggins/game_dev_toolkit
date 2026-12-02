import { Router } from "@solidjs/router";
import { FileRoutes } from "@solidjs/start/router";
import { Suspense } from "solid-js";
import { clientOnly } from "@solidjs/start";
import Nav from "~/components/Nav";
import "./app.css";
import ThemeProvider from "./components/ThemeContext";

const Sidebar = clientOnly(() => import("./components/Sidebar"));

export default function App() {
  return (
    <ThemeProvider>
      <div class="w-full h-screen flex flex-row">
        <Router
          root={(props) => (
            <>
              {/* <!-- Navigation Bar --> */}
              <Suspense fallback={<div>Loading...</div>}>
                <Sidebar />
              </Suspense>
              <div class="flex-1 flex flex-col">
                {/* <!-- Sidebar --> */}
                <Nav />
                <main class="flex-1 overflow-auto">
                  <Suspense fallback={<div>Loading...</div>}>{props.children}</Suspense>
                </main>
              </div>
            </>
          )}
        >
          {/* <!-- Main Layout --> */}
          <FileRoutes />
        </Router>
      </div>
    </ThemeProvider>
  );
}
