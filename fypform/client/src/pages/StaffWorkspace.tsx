import ProductShell from "@/components/ProductShell";
import {useDemoSelection} from "./CfgsReplay";
import {cfgsStudent} from "@shared/cfgs";
import { ClerkProvider, Show, SignIn, SignOutButton, UserButton, useAuth } from "@clerk/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink } from "@trpc/client";
import { useState, type ReactNode } from "react";
import superjson from "superjson";
import { motion, MotionConfig } from "framer-motion";
import { BarChart3, ClipboardCheck, Users } from "lucide-react";
import { trpc } from "@/lib/trpc";
import "./student-portal.css";

import StudentAssistant from "./StudentAssistant";

type StaffRoute = "/advisor" | "/admin";

function StaffSession({ children, route, advisor }: { children: ReactNode; route: StaffRoute; advisor:string }) {
  const { getToken } = useAuth();
  const [queryClient] = useState(() => new QueryClient());
  const [client] = useState(() => trpc.createClient({
    links: [httpBatchLink({
      url: "/api/trpc",
      methodOverride: "POST",
      transformer: superjson,
      async headers() {
        const token = await getToken();
        return token ? { Authorization: "Bearer " + token, ...(advisor ? {"X-CFGS-Advisor":advisor} : {}) } : {};
      },
    })],
  }));
  return (
    <trpc.Provider client={client} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        <header className="student-session-toolbar">
          <UserButton />
          <SignOutButton redirectUrl={route}><button type="button">Sign out</button></SignOutButton>
        </header>
        {route === "/advisor" && <StudentAssistant key={advisor} advisor={advisor} client={client} role="advisor" />}
        {children}
      </QueryClientProvider>
    </trpc.Provider>
  );
}

function StaffAccess({ title, children, route }: { title: string; children: ReactNode; route: StaffRoute }) {
  const { userId } = useAuth();
  const isAdvisor = route === "/advisor";
  const number = useDemoSelection();
  const advisor = isAdvisor && import.meta.env.DEV ? cfgsStudent(number).advisor.id : "";
  return <>
    <Show when="signed-out">
      <main className="portal-landing">
        <header className="portal-header">
          <a href={route} className="portal-brand">
            <img src="/aiu-official-logo-trim.png" alt="" width={48} height={48} />
            <span>Albukhary International University<small>{isAdvisor ? "Advisor portal" : "Administration portal"}</small></span>
          </a>
          <nav aria-label="Portal navigation"><a href="/">Student portal</a><a href={isAdvisor ? "/admin" : "/advisor"}>{isAdvisor ? "Admin portal" : "Advisor portal"}</a></nav>
        </header>
        <div className="portal-landing-main">
          <motion.section className="portal-landing-hero portal-advisor-entry"
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}>
            <div>
              <h1>{isAdvisor ? "Academic advising at AIU" : "AIU administration"}</h1>
              <p>{isAdvisor
                ? "Review attendance and semester results for your assigned students, then keep track of advising meetings and follow-ups."
                : "Manage the student roster, advisor assignments, and attendance submissions. Sign in with the designated admin email."}</p>
            </div>
              <section className="portal-advisor-clerk" aria-label={title}>
                <SignIn routing="hash" forceRedirectUrl={route} transferable={false}
                  fallback={<p role="status">Loading Clerk sign-in…</p>}
                  appearance={{ elements: { rootBox: { width: "100%" }, cardBox: { width: "100%" } } }}
                />
              </section>
          </motion.section>
          {isAdvisor && (
            <section className="portal-how" aria-labelledby="advisor-public-overview">
              <h2 id="advisor-public-overview">Inside the advisor workspace</h2>
              <div className="portal-step-grid">
                <article>
                  <Users size={23} aria-hidden="true" />
                  <h3>Assigned students</h3>
                  <p>Search your roster and open an individual student’s academic profile.</p>
                </article>
                <article>
                  <BarChart3 size={23} aria-hidden="true" />
                  <h3>Academic performance</h3>
                  <p>Compare attendance and grades by course, and see which students need a review.</p>
                </article>
                <article>
                  <ClipboardCheck size={23} aria-hidden="true" />
                  <h3>Meetings and follow-ups</h3>
                  <p>Record meetings, track due dates, and share follow-up actions with students.</p>
                </article>
              </div>
            </section>
          )}
        </div>
      </main>
    </Show>
    <Show when="signed-in">
      <StaffSession key={userId+":"+advisor} route={route} advisor={advisor}>{children}</StaffSession>
    </Show>
  </>;
}

export default function StaffWorkspace({ title, children, route }: { title: string; children: ReactNode; route: StaffRoute }) {
  const key = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim();
  const portalName = route === "/advisor" ? "AIU Advisor Portal" : "AIU Admin Portal";
  if (!key) return <main className="admin-shell"><h1>{title}</h1><p role="alert">Clerk sign-in is not configured. Contact the portal administrator.</p><a href="/">Return to the student overview</a></main>;
  return (
    <ClerkProvider publishableKey={key} afterSignOutUrl={route}
      localization={{ signIn: { start: {
        title: `Sign in to ${portalName}`,
        titleCombined: `Sign in to ${portalName}`,
        subtitle: "Welcome back. Sign in with your authorized university account.",
        subtitleCombined: "Welcome back. Sign in with your authorized university account.",
      } } }}>
      <ProductShell><MotionConfig reducedMotion="user"><StaffAccess title={title} route={route}>{children}</StaffAccess></MotionConfig></ProductShell>
    </ClerkProvider>
  );
}
