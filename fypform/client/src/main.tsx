import { trpc } from "@/lib/trpc";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink } from "@trpc/client";
import { createRoot } from "react-dom/client";
import superjson from "superjson";
import App from "./App";
import * as Sentry from "@sentry/react";
import { MotionConfig } from "framer-motion";


if (import.meta.env.VITE_SENTRY_DSN) Sentry.init({ dsn: import.meta.env.VITE_SENTRY_DSN, tracesSampleRate: 0, beforeSend(event) { delete event.user; delete event.request; delete event.breadcrumbs; return event; } });
import "./index.css";
import "./portal-design.css";
import "./desktop-theme.css";

const queryClient = new QueryClient();

const trpcClient = trpc.createClient({
  links: [
    httpBatchLink({
      url: "/api/trpc",
      methodOverride: "POST",
      transformer: superjson,
    }),
  ],
});

createRoot(document.getElementById("root")!).render(
  <trpc.Provider client={trpcClient} queryClient={queryClient}>
    <QueryClientProvider client={queryClient}>
      <Sentry.ErrorBoundary fallback={<main role="alert">The portal could not load. Refresh the page to try again.</main>}>
        <MotionConfig reducedMotion="user"><App /></MotionConfig>
      </Sentry.ErrorBoundary>
    </QueryClientProvider>
  </trpc.Provider>
);
