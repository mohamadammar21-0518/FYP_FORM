import {ClerkProvider,Show,UserButton,SignInButton,SignUpButton,SignOutButton} from "@clerk/react";
import {lazy,Suspense,useState} from "react";
import {motion,MotionConfig} from "framer-motion";
import {ArrowRight,ArrowUpRight,BookOpen,FileUp,UsersRound,Menu,X} from "lucide-react";
import "./student-portal.css";
import "./landing-refresh.css";
import "./landing-enhanced.css";
const SignedInStudent = lazy(() => import("./SignedInStudent"));
import "./hybrid.css";
import "./landing-header.css";

const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim();

function AccountActions() {
  if (!publishableKey) {
    return (
      <a className="portal-signin-link" href="#access">
        Sign in / Sign up
      </a>
    );
  }
  return (
    <>
      <Show when="signed-out">
        <SignInButton mode="modal" forceRedirectUrl="/" signUpForceRedirectUrl="/">
          <button type="button" className="btn-secondary">Sign in</button>
        </SignInButton>
        <SignUpButton mode="modal" forceRedirectUrl="/" signInForceRedirectUrl="/">
          <button className="portal-signin-link btn-primary" type="button">
            Create account
          </button>
        </SignUpButton>
      </Show>
      <Show when="signed-in">
        <UserButton />
        <SignOutButton redirectUrl="/">
          <button type="button">Sign out</button>
        </SignOutButton>
      </Show>
    </>
  );
}

function Landing() {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <MotionConfig reducedMotion="user">
      <div className="portal-landing portal-landing-enhanced">
        <a className="portal-skip" href="#portal-content">Skip to content</a>
        
        {/* Enhanced Header */}
        <header className="landing-masthead" onKeyDown={event => { if (event.key === "Escape") { setMenuOpen(false); event.currentTarget.querySelector<HTMLButtonElement>(".landing-menu-toggle")?.focus(); } }}>
          <a href="/" className="landing-brand">
            <img
              src="/aiu-official-logo-trim.png"
              alt=""
              width="48"
              height="48"
            />
            <span>
              <strong>AIU <span className="landing-brand-divider">/</span> Student Portal</strong>
              <small>Albukhary International University</small>
            </span>
          </a>
          <div id="student-identity-slot" />
          <button className="landing-menu-toggle" type="button" aria-expanded={menuOpen} aria-controls="student-main-navigation" onClick={() => setMenuOpen(value => !value)}>{menuOpen ? "Close menu" : "Menu"} {menuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}</button>
          <nav id="student-main-navigation" data-open={menuOpen} aria-label="Portal navigation" onClick={event => { if ((event.target as HTMLElement).closest("a")) setMenuOpen(false); }}>
            {publishableKey ? (
              <Show when="signed-out">
                <a href="#how-it-works">How it works</a>


              </Show>
            ) : (
              <><a href="#how-it-works">How it works</a></>
            )}
            <a className="masthead-university" href="https://aiu.edu.my/" target="_blank" rel="noreferrer">Discover AIU <ArrowUpRight size={14} aria-hidden="true" /></a>
            <a href="https://elearning.aiu.edu.my/" target="_blank" rel="noopener noreferrer">eLearning <ArrowUpRight size={14} aria-hidden="true"/></a>
            <a href="https://studenthub.aiu.edu.my/" target="_blank" rel="noopener noreferrer">Student Hub <ArrowUpRight size={14} aria-hidden="true"/></a>
            {publishableKey&&<Show when="signed-in"><a href="#student/settings">Profile</a></Show>}
            <div className="landing-account-actions"><AccountActions /></div>
          </nav>
        </header>

        {publishableKey && (
          <Show when="signed-in">
            <div id="portal-content" tabIndex={-1}><Suspense fallback={<p className="portal-skeleton" role="status">Loading your student workspace…</p>}><SignedInStudent /></Suspense></div>
          </Show>
        )}

        {publishableKey ? (
          <Show when="signed-out">
            <PublicOverview />
          </Show>
        ) : (
          <PublicOverview />
        )}
      </div>
    </MotionConfig>
  );
}

function PublicOverview() {
  return <main id="portal-content" className="hy-public" tabIndex={-1}>
    <motion.section className="hy-cover" initial={{opacity:0}} animate={{opacity:1}}>
      <div>ALBUKHARY INTERNATIONAL UNIVERSITY</div>
      <h1>Your semester,<br/>in one place.</h1>
      <p>See how your grades are changing, plan the classes you need to attend and arrange a meeting with your advisor.</p>
        <div className="hy-actions">{publishableKey ? <SignInButton mode="modal" forceRedirectUrl="/" signUpForceRedirectUrl="/"><button type="button">Sign in to your portal <ArrowUpRight size={18} aria-hidden="true" /></button></SignInButton> : <a href="#access">Student account access <ArrowUpRight size={18} aria-hidden="true" /></a>}<a href="#how-it-works">How it works <ArrowRight size={16} aria-hidden="true" /></a></div>
    </motion.section>
    <section id="how-it-works">
      <h2>First time here?</h2>
      <p>Create an account with your university email. Have your student ID and current course list ready. You can save a draft and return later.</p>
      <div className="hy-steps">
        <article><BookOpen/><h3>Set up your semester</h3><p>Choose your advisor and add the courses you are taking.</p></article>
        <article><FileUp/><h3>Bring in your results</h3><p>Upload a result sheet or enter grades by hand. Review each course before saving.</p></article>
        <article><UsersRound/><h3>Plan your next steps</h3><p>Check attendance across courses and ask your advisor for support.</p></article>
      </div>
    </section>
    {!publishableKey && <section id="access" className="portal-access"><h2>Student account access</h2><p>Sign-in is awaiting configuration. Contact your portal administrator.</p></section>}
    <footer className="welcome-footer"><span>AIU Student Journey <small>Independent final-year student project</small></span><nav aria-label="Footer navigation"><a href="https://aiu.edu.my/" target="_blank" rel="noreferrer">University website</a><a href="/advisor">Advisor portal</a><a href="/admin">Administration</a></nav></footer>
  </main>;
}

export default function StudentLandingEnhanced() {
  return publishableKey ? (
    <ClerkProvider publishableKey={publishableKey} afterSignOutUrl="/">
      <Landing />
    </ClerkProvider>
  ) : (
    <Landing />
  );
}
