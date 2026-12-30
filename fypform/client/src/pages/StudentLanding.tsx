import {
  ClerkProvider,
  Show,
  UserButton,
  SignInButton,
  SignUpButton,
  SignOutButton,
} from "@clerk/react";
import { useState } from "react";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  ChartNoAxesColumnIncreasing,
  FileUp,
  GraduationCap,
  UsersRound,
  ShieldCheck,
  ClipboardCheck,
  ArrowUpRight,
} from "lucide-react";
import "./student-portal.css";
import "./landing-refresh.css";
import SignedInStudent from "./SignedInStudent";
import { semesterLabel, semesterList } from "@shared/courses";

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
          <SignInButton mode="modal" forceRedirectUrl="/" signUpForceRedirectUrl="/"><button type="button">Sign in</button></SignInButton>
          <SignUpButton mode="modal" forceRedirectUrl="/" signInForceRedirectUrl="/"><button className="portal-signin-link" type="button">
            Sign up
          </button></SignUpButton>
      </Show>
      <Show when="signed-in">
        <UserButton />
        <SignOutButton redirectUrl="/"><button type="button">Sign out</button></SignOutButton>
      </Show>
    </>
  );
}

const steps = [
  {
    title: "Enter current attendance",
    text: "Record your current semester and attendance for each course.",
    Icon: BookOpen,
  },
  {
    title: "Import previous results",
    text: "Upload a PDF result sheet and review its courses, grades, and CGPA before saving.",
    Icon: FileUp,
  },
  {
    title: "Review your overview",
    text: "See current attendance together with your previous semester results.",
    Icon: ChartNoAxesColumnIncreasing,
  },
];

function Landing() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="portal-landing">
        <a className="portal-skip" href="#portal-content">Skip to content</a>
        <header className="portal-header">
          <a href="/" className="portal-brand">
            <img
              src="/aiu-official-logo-trim.png"
              alt=""
              width="48"
              height="48"
            />
            <span>
              Albukhary International University
              <small>FYP Student Portal</small>
            </span>
          </a>
          <nav aria-label="Portal navigation">
            {publishableKey ? (
              <Show when="signed-out"><a href="#how-it-works">How it works</a></Show>
            ) : (
              <a href="#how-it-works">How it works</a>
            )}
            <a href="#portal-benefits">Features</a>
            <a href="https://aiu.edu.my/">University website</a>
            <a href="/advisor">Staff portal</a>
            <AccountActions />
          </nav>
        </header>
        {publishableKey && (
          <Show when="signed-in">
            <div id="portal-content" tabIndex={-1}><SignedInStudent /></div>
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
  const [step, setStep] = useState(0);
  const [semester, setSemester] = useState(2);
  const active = steps[step];
  return (
    <main className="portal-landing-main" id="portal-content" tabIndex={-1}>
      <motion.section
        className="portal-landing-hero"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.08 }}
        >
          <span className="landing-kicker">STUDENT SUCCESS AT AIU</span>
          <h1>See your progress.<br /><em>Shape what’s next.</em></h1>
          <p>
            Bring your attendance, semester results, and advising follow-ups together in one clear academic overview.
          </p>
          <div className="portal-hero-actions">
            {publishableKey && (
                <SignInButton mode="modal" forceRedirectUrl="/" signUpForceRedirectUrl="/"><motion.button type="button" whileTap={{ scale: 0.98 }}>
                  Sign in to your portal <ArrowRight size={18} aria-hidden="true" />
                </motion.button></SignInButton>
            )}
            <a href="#how-it-works">See how it works</a>
          </div>
        </motion.div>
      </motion.section>
      <div className="landing-intro-strip" aria-label="Portal highlights">
        <div><BookOpen size={20}/><span><strong>Current semester</strong><small>Keep attendance in view</small></span></div>
        <div><ChartNoAxesColumnIncreasing size={20}/><span><strong>Academic progress</strong><small>See grades and trends</small></span></div>
        <div><UsersRound size={20}/><span><strong>Advising support</strong><small>Follow up with your advisor</small></span></div>
      </div>
      <section className="landing-benefits" id="portal-benefits" aria-labelledby="benefits-heading">
        <div className="landing-section-intro"><div><span className="landing-eyebrow">YOUR ACADEMIC WORKSPACE</span><h2 id="benefits-heading">Everything you need to understand your progress</h2></div><p>Build a clearer picture of your studies, one semester at a time.</p></div>
        <div className="landing-benefit-grid">
          {[
            { icon: ClipboardCheck, number: "01", title: "Stay on top of attendance", description: "Add your current courses and attendance, then see which courses may need a closer look." },
            { icon: FileUp, number: "02", title: "Bring your results together", description: "Upload previous result sheets or enter them manually. Review and correct the details before saving." },
            { icon: ChartNoAxesColumnIncreasing, number: "03", title: "Explore your performance", description: "View your saved GPA and CGPA over time and see the distribution of your recorded grades." },
            { icon: UsersRound, number: "04", title: "Prepare for advising", description: "Find your assigned advisor and see the follow-up actions they choose to share with you." },
          ].map(({icon: Icon, number, title, description}) => <motion.article key={number} whileHover={{ y: -4 }} transition={{duration:.2}}>
            <div className="landing-card-top"><span><Icon size={21}/></span><small>{number}</small></div><h3>{title}</h3><p>{description}</p>
          </motion.article>)}
        </div>
      </section>
      <section id="how-it-works" className="portal-how">
        <span className="landing-eyebrow">GETTING STARTED</span><h2>Three steps to your overview</h2><p className="landing-section-copy">Select a step to explore how your workspace comes together.</p>
        <div
          className="portal-step-grid portal-step-controls"
          role="group"
          aria-label="Student workflow"
        >
          {steps.map(({ title, Icon }, index) => (
            <motion.button
              key={title}
              type="button"
              aria-pressed={step === index}
              aria-controls="portal-step-detail"
              onClick={() => setStep(index)}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.98 }}
            >
              <Icon size={23} aria-hidden="true" />
              <span>{title}</span>
            </motion.button>
          ))}
        </div>
        <div id="portal-step-detail" className="portal-step-detail">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={step}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
            >
              <h3>{active.title}</h3>
              <p>{active.text}</p>
              {step === 1 && (
                <div className="portal-semester-demo">
                  <label>
                    Try a current semester{" "}
                    <select
                      value={semester}
                      onChange={event =>
                        setSemester(Number(event.target.value))
                      }
                    >
                      {semesterList.map((value, index) => (
                        <option key={value} value={index + 1}>
                          {semesterLabel(value)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div aria-live="polite">
                    {semester === 1 ? (
                      <p>No previous result sheets for Semester 1.</p>
                    ) : (
                      <ul>
                        {Array.from({ length: semester - 1 }, (_, index) => (
                          <motion.li
                            key={index}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                          >
                            <FileUp size={17} aria-hidden="true" /> Semester{" "}
                            {index + 1} result sheet PDF
                          </motion.li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </section>
      <section className="landing-roles" aria-labelledby="roles-heading">
        <div className="landing-section-intro"><div><span className="landing-eyebrow">BUILT FOR YOUR UNIVERSITY</span><h2 id="roles-heading">The right workspace for your role</h2></div><p>Choose the portal that matches the work you need to do.</p></div>
        <div className="landing-role-grid">
          <article><GraduationCap size={24}/><h3>Students</h3><p>Record attendance, review semester results, and see your progress and shared follow-ups.</p>{publishableKey ? <SignInButton mode="modal" forceRedirectUrl="/"><button type="button">Open student sign in <ArrowUpRight size={16}/></button></SignInButton> : <a href="#access">Student access <ArrowUpRight size={16}/></a>}</article>
          <article><UsersRound size={24}/><h3>Advisors</h3><p>Review assigned students’ records, prepare for meetings, and manage advising follow-ups.</p><a href="/advisor">Go to advisor portal <ArrowUpRight size={16}/></a></article>
          <article><ShieldCheck size={24}/><h3>Administration</h3><p>Manage roster assignments, account links, and student records across the system.</p><a href="/admin">Go to admin portal <ArrowUpRight size={16}/></a></article>
        </div>
      </section>
      <section className="landing-faq" aria-labelledby="faq-heading"><div><span className="landing-eyebrow">BEFORE YOU BEGIN</span><h2 id="faq-heading">A few helpful details</h2><p>Get ready to build your academic overview.</p></div><div>
        <details><summary>What should I prepare?</summary><p>Have your student ID, current course attendance, and any previous semester result sheets available. You can add previous results manually if needed.</p></details>
        <details><summary>What happens when I upload a PDF?</summary><p>The portal attempts to read the result sheet and opens an editable review. Check the extracted details against your original sheet before saving.</p></details>
        <details><summary>What can my advisor see?</summary><p>Once your account is linked to the student roster, your assigned advisor can review your saved academic information and record advising follow-ups.</p></details>
      </div></section>
      <footer className="landing-footer"><div><strong>AIU Academic Portal</strong><p>Supporting a clearer view of your academic journey.</p></div><div><a href="https://aiu.edu.my/">University website</a><a href="/advisor">Advisor portal</a><a href="/admin">Admin portal</a></div></footer>
      <section id="access" className="portal-access">
        {!publishableKey ? (
          <>
            <h2>Student account access</h2>
            <p>Student sign-in will be available once Clerk is configured.</p>
          </>
        ) : null}
        {import.meta.env.DEV && (
          <a className="portal-signin-link" href="/student-preview">
            Open the local student preview{" "}
            <ArrowRight size={17} aria-hidden="true" />
          </a>
        )}
      </section>
    </main>
  );
}

export default function StudentLanding() {
  return publishableKey ? (
    <ClerkProvider publishableKey={publishableKey} afterSignOutUrl="/">
      <Landing />
    </ClerkProvider>
  ) : (
    <Landing />
  );
}
