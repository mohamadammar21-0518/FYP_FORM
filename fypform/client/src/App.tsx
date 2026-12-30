import { lazy, Suspense } from "react";
const Demo = lazy(()=>import("./pages/Cohort"));
const ComponentPreview = lazy(() => import("./pages/ComponentPreview"));
const PortalPreview = lazy(() => import("./design-system/PortalPreview"));

const Advisor = lazy(() => import("./pages/Advisor"));
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
const Admin = lazy(() => import("./pages/Admin"));
import { Route, Switch, useLocation } from "wouter";
import { AnimatePresence, motion } from "framer-motion";
const GalleryPreview = lazy(() => import("./pages/GalleryPreview"));
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
const StudentPreview = lazy(() => import("./pages/StudentPreview"));
import StudentLandingEnhanced from "./pages/StudentLandingEnhanced";
import StaffWorkspace from "./pages/StaffWorkspace";

function Router() {
  const [location] = useLocation();
  return (
    <AnimatePresence mode="wait"><motion.div className="portal-app" key={location} initial={false} animate={{ opacity: 1 }} exit={{ opacity: 1 }}>
    <Switch>
      {import.meta.env.DEV && <Route path="/cohort-preview">{()=> <Demo mode="preview"/>}</Route>}
      <Route path="/" component={StudentLandingEnhanced} />
      <Route path="/student/setup" component={StudentLandingEnhanced} />
      {import.meta.env.DEV && <Route path="/component-preview" component={ComponentPreview} />}
      {import.meta.env.DEV && <Route path="/portal-preview" component={PortalPreview} />}
      {import.meta.env.DEV && <Route path="/gallery-preview" component={GalleryPreview} />}
      {import.meta.env.DEV && (
        <Route path="/student-preview" component={StudentPreview} />
      )}
      <Route path="/student-form">{() => <Home />}</Route>
      <Route path="/advisor">{() => <StaffWorkspace title="Advisor sign-in" route="/advisor"><Advisor /></StaffWorkspace>}</Route>
      <Route path="/admin">{() => <StaffWorkspace title="Admin sign-in" route="/admin"><Admin /></StaffWorkspace>}</Route>
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch></motion.div></AnimatePresence>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <TooltipProvider>
          <Toaster />
          <Suspense fallback={<main className="portal-access" role="status"><div className="portal-skeleton">Loading your workspace…</div></main>}><Router /></Suspense>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
