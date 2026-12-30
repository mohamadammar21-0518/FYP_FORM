import {createPortal} from "react-dom";
import {cfgsStudent} from "@shared/cfgs";
import {DemoAttendance} from "./AttendanceDesk";
import {AcademicDesk} from "./AcademicDesk";
import type {CurrentSemester,PreviousResult} from "@shared/studentPortal";
import {AdvisorDesk} from "./AdvisorDesk";
import {StudentSettings} from "./StudentSettings";
import {Sections,StudentInbox,CourseList,WeeklyGrid,loadPrefs} from "./StudentTools";
import {SlidersHorizontal,Ellipsis} from "lucide-react";
import {AttendanceNotice} from "./AttendanceSimulation";
import { StudentProgress } from "./ProgressSupport";
import { StudentReplay, useDemoSelection, DemoProgress } from "./CfgsReplay";
import {useQuery} from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useAuth, useUser } from "@clerk/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowDown, ArrowLeft, ArrowRight, FileUp, PanelsTopLeft, NotebookTabs, ChartNoAxesCombined, CalendarCheck2, Medal, MessagesSquare } from "lucide-react";
import Home from "./Home";
import StudentSetup,{SetupWalkthrough} from "./StudentSetup";
import { httpBatchLink } from "@trpc/client";
import superjson from "superjson";
import { trpc } from "@/lib/trpc";
import PreviousResults from "./PreviousResults";

import StudentAchievements from "./StudentAchievements";
import StudentAssistant from "./StudentAssistant";
import { StudentAnalytics } from "./StudentAnalytics";

import { semesterLabel, semesterList, studyYearForSemester } from "@shared/courses";

const NAV_LABELS = {
  overview:"Overview", results:"Academics", attendance:"Attendance", support:"Progress & insights",
  achievements:"Achievements", advisor:"My advisor", settings:"Profile & settings"
};
type Area = keyof typeof NAV_LABELS;
function linkedArea():Area {
  const route=window.location.hash.match(/^#student\/([a-z]+)(?:\/[a-z-]+)?$/)?.[1];
  return route && Object.hasOwn(NAV_LABELS,route) ? route as Area : "overview";
}
const icons = {overview:PanelsTopLeft,results:NotebookTabs,attendance:CalendarCheck2,support:ChartNoAxesCombined,achievements:Medal,advisor:MessagesSquare,settings:SlidersHorizontal};

function StudentWorkspace({ id, name, profileImageUrl }: { id: string; name: string; profileImageUrl?: string }) {
  const reducedMotion = useReducedMotion();
  const { getToken } = useAuth();
  const client = useMemo(
    () => trpc.createClient({
      links: [httpBatchLink({
        url: "/api/trpc",
        transformer: superjson,
        methodOverride: "POST",
        async headers() {
          const token = await getToken();
          return token ? { Authorization: "Bearer " + token } : {};
        },
      })],
    }),
    [getToken]
  );

  const key = "fyp-clerk-form:" + id;
  const [personal, setWorkspace] = useState<Awaited<ReturnType<typeof client.studentPortal.workspace.query>>>();
  const [personalMode,setPersonalMode] = useState(false);
  const number = useDemoSelection();
  const demo = personal?.demoReplay && !personalMode;
  const selected = useQuery({
    queryKey:["cfgs-replay",number],
    refetchInterval:15000,
    queryFn:()=>client.progress.cfgsReplay.query({number}),
    enabled:!!demo,
  });
  const record = demo ? selected.data : undefined;
  type Practice = {number:number;current:CurrentSemester;results:Record<string,PreviousResult>};
  const [practices,storePractice]=useState<Record<number,Practice|undefined>>({});
  const setPractice=(value:Practice|null)=>storePractice(old=>({...old,[number]:value??undefined}));
  const [area, selectArea] = useState<Area>(linkedArea);
  const trial=demo&&(area==="overview"||area==="results"||area==="settings")?practices[number]:undefined;
  const workspace = demo ? (record && personal ? {
    ...personal,current:trial?.current??record.current,results:trial?.results??record.results,
    assignedAdvisor:record.current.studentAdvisor,sharedActions:record.sharedActions,
  } : undefined) : personal;
  const [loadError, setLoadError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [editing, setEditing] = useState(false);
  const [walkthrough,setWalkthrough]=useState(false);
  const [more,setMore]=useState(false);
  useEffect(()=>{
    function sync(){
      if(location.hash&&!location.hash.startsWith("#student/"))return;
      setEditing(false);setMore(false);selectArea(linkedArea());if(location.hash==="#student/results/past")selectTab("Past results");window.scrollTo(0,0);
    }
    window.addEventListener("hashchange",sync);
    return ()=>window.removeEventListener("hashchange",sync);
  },[]);
  const [advisorTarget,targetAdvisor]=useState<{page:string}>();
  const [academicTab, selectTab] = useState(location.hash==="#student/results/past"?"Past results":"Current semester");
  const preferenceId=demo?id+":demo:"+number:id;
  const [overrides,setOverrides]=useState<Record<string,ReturnType<typeof loadPrefs>>>({});
  const prefs=overrides[preferenceId]??loadPrefs(preferenceId);
  const changePrefs=(next:typeof prefs)=>setOverrides(values=>({...values,[preferenceId]:next}));
  function setArea(next:Area,fromMenu=false){
    setEditing(false);
    targetAdvisor(undefined);
    setMore(false);
    if(next==="results") selectTab(fromMenu?"Current semester":"Past results");
    if(next!==linkedArea())location.hash="student/"+next;
    selectArea(next);
    window.scrollTo(0,0);
  }
  const [galleryHeader, setGalleryHeader] = useState<HTMLDivElement | null>(null);
  const [updated, setUpdated] = useState(false);
  const year = new Date().getFullYear();
  const [academicYear, setAcademicYear] = useState(() => {
    try { return sessionStorage.getItem(key + ":result-year") ?? year + "/" + (year + 1); }
    catch { return year + "/" + (year + 1); }
  });

  useEffect(() => {
    const controller = new AbortController();
    setLoadError("");
    void client.studentPortal.workspace
      .query(undefined, { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setWorkspace(data); })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setLoadError(error instanceof Error && error.message.includes("Too many r")
            ? "The portal has reached its request limit. Wait a few minutes, then try again."
            : error instanceof Error && error.message ? error.message : "Unable to load your student records.");
      });
    return () => controller.abort();
  }, [client, loadAttempt]);

  const identitySlot=document.getElementById("student-identity-slot");
  const saved = workspace?.current;
  useEffect(()=>{
    if(!workspace)return;
    if(!saved&&!demo&&location.pathname==="/")history.replaceState(null,"","/student/setup");
    if(saved&&location.pathname==="/student/setup")history.replaceState(null,"","/");
  },[workspace,saved,demo]);
  const hasPrevious = semesterList.findIndex(s => s === saved?.semester) > 0;
  const earlierSemesters = semesterList.slice(0, Math.max(0, semesterList.findIndex(s => s === saved?.semester)));
  const priorResults = Object.entries(workspace?.results ?? {})
    .filter(([period]) => earlierSemesters.some(s => period.endsWith(" " + s)))
    .sort(([l], [r]) => r.localeCompare(l));

  const missingSemesters = earlierSemesters.filter(s => !priorResults.some(([p]) => p.endsWith(" " + s)));
  const yearOptions = Array.from(new Set([
    ...Array.from({ length: 10 }, (_, i) => (year - i) + "/" + (year - i + 1)),
    ...priorResults.map(([p]) => p.slice(0, 9)),
  ])).sort().reverse();
  const resultYear = yearOptions.includes(academicYear) ? academicYear : yearOptions[0];

  function showForm(show: boolean) { setEditing(show); window.scrollTo(0, 0); }

  const controls = personal?.demoReplay && !editing && <details className="student-demo-tools"><summary>{demo?"Demo workspace · "+cfgsStudent(number).name:"Demo tools"}</summary><div className="demo-dock">
    <strong>{demo?"CFGS · Synthetic":"Personal workspace"}</strong>
    <button onClick={()=>{setWalkthrough(true);window.scrollTo(0,0)}}>Try student setup <ArrowRight size={15}/></button>
    <button className="sdb-edit-btn" onClick={()=>{setPersonalMode(!personalMode);setUpdated(false);setArea("overview");}}>
      {demo ? "Personal workspace" : "Explore CFGS students"}
    </button>
    {demo && <details className="hy-demo" key={area}><summary>Switch student · {cfgsStudent(number).name}</summary><StudentReplay client={client} key={number} pickerOnly/></details>}
  </div></details>;
  if (demo && !record) return <>{controls}{selected.isError?<button onClick={()=>void selected.refetch()}>Retry loading profile</button>:<p role="status">Loading student records...</p>}</>;
  if (!workspace) return (
    <section className="portal-access">
      {loadError
        ? <><p role="alert">{loadError}</p><button className="aiu-primary-action" type="button" onClick={() => setLoadAttempt(a => a + 1)}>Try again</button></>
        : <div role="status" className="portal-skeleton">Loading your student records…<div className="loading-cards" aria-hidden="true"><i/><i/><i/></div></div>}
    </section>
  );

  if(walkthrough&&personal?.demoReplay)return <SetupWalkthrough client={client} advisors={workspace.advisorOptions} assigned={null} finish={()=>{setWalkthrough(false);window.scrollTo(0,0)}}/>;
  if(!saved&&!demo)return <>{controls}<StudentSetup client={client} advisors={workspace.advisorOptions} assigned={workspace.assignedAdvisor}
    finish={()=>{setWorkspace(undefined);setLoadAttempt(n=>n+1);setUpdated(true);setArea("overview")}}/></>;
  return (
    <>
      {controls}

      <AnimatePresence mode="wait" initial={false}>
          {/* Student workspace remains mounted while editing. */}
          <motion.main
            key="dashboard"
            className="sdb-main student-workspace-main aiu-student-dashboard" data-large={prefs.large} data-contrast={prefs.contrast} data-reduced={prefs.reduced}
            onClickCapture={event => {
              const link = (event.target as HTMLElement).closest('a[href^="#"]');
              const hash = link?.getAttribute('href');
              const dest: Area | null =
                hash === "#previous-results" ? "results" :
                hash === "#student-achievements" ? "achievements" :
                hash === "#assigned-advisor" ? "advisor" :
                (hash === "#attendance-heading" || hash === "#performance-trend-heading") ? "overview" : null;
              if (dest && dest !== area) {
                event.preventDefault();
                setArea(dest);
                setTimeout(() => document.getElementById(hash!.slice(1))?.scrollIntoView({ block: "start" }), 0);
              }
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="student-ambient-background" aria-hidden="true">
              <motion.span
                className="student-ambient-light student-ambient-lavender"
                animate={reducedMotion || prefs.reduced ? undefined : {
                  transform: ["translate(0px, 0px) scale(1)", "translate(70px, 45px) scale(1.12)", "translate(-25px, 85px) scale(1.04)", "translate(0px, 0px) scale(1)"],
                }}
                transition={{ duration: 28, repeat: Infinity, ease: "easeInOut" }}
              />
              <motion.span
                className="student-ambient-light student-ambient-mint"
                animate={reducedMotion || prefs.reduced ? undefined : {
                  transform: ["translate(0px, 0px) scale(1)", "translate(-60px, -65px) scale(1.08)", "translate(35px, -20px) scale(1.16)", "translate(0px, 0px) scale(1)"],
                }}
                transition={{ duration: 34, repeat: Infinity, ease: "easeInOut" }}
              />
              <motion.span
                className="student-ambient-light student-ambient-blue"
                animate={reducedMotion || prefs.reduced ? undefined : {
                  transform: ["translate(0px, 0px) scale(1)", "translate(45px, -40px) scale(1.15)", "translate(-50px, 35px) scale(1.05)", "translate(0px, 0px) scale(1)"],
                }}
                transition={{ duration: 38, repeat: Infinity, ease: "easeInOut" }}
              />
            </div>
            {/* ── Tab nav (picked up by ProductShell sidebar) ── */}
            <nav className="hy-nav" data-more={more} aria-label="Student workspace pages">
              <a className="hy-sidebar-brand" href="#student/overview"><span className="hy-brand-mark">AIU<span /></span><span>Student Portal<small>YOUR LEARNING JOURNEY</small></span></a>
              <span className="hy-sidebar-caption">WORKSPACE</span>
              {(Object.entries(NAV_LABELS) as [Area, string][]).map(([k, label]) => {
                const Icon = icons[k];
                return (
                <motion.button
                  key={k}
                  whileHover={reducedMotion || prefs.reduced ? undefined : { x: 3 }}
                  whileTap={reducedMotion || prefs.reduced ? undefined : { scale: 0.97 }}
                  transition={{ type: "spring", stiffness: 420, damping: 28 }}
                  id={"sdb-tab-" + k}
                  aria-current={area === k ? "page" : undefined}
                  onClick={() => setArea(k,true)}
                >
                  <motion.span
                    className="hy-nav-icon"
                    aria-hidden="true"
                    initial={reducedMotion || prefs.reduced ? false : { scale: 0.75, opacity: 0 }}
                    animate={{ scale: area === k ? 1.12 : 1, opacity: 1 }}
                    whileHover={reducedMotion || prefs.reduced ? undefined : { scale: 1.2, rotate: 5 }}
                    transition={{ type: "spring", stiffness: 380, damping: 20 }}
                  >
                    <Icon size={18}/>
                  </motion.span>
                  <span className="hy-nav-label">{label}</span>
                  {area === k && <motion.span className="hy-nav-indicator" layoutId="student-nav-indicator" transition={{type:"spring",stiffness:380,damping:32}} aria-hidden="true" />}
                </motion.button>
              );})}
              <button className="hy-more" aria-expanded={more} data-active={["support","settings","achievements"].includes(area)} onClick={()=>setMore(!more)}><Ellipsis size={18}/>{more?"Close":"More"}</button>
            </nav>

            {editing && <section className="semester-editor-inline" aria-label="Edit current semester">
            <div className="aiu-workspace-banner">
              <button type="button" onClick={() => showForm(false)}>
                <ArrowLeft size={17} aria-hidden="true" /> Back to {NAV_LABELS[area].toLowerCase()}
              </button>
            </div>
            {record&&<p className="demo-dock">Practice editor · Changes affect this student’s Overview, Academics and Settings only. Reload to discard.</p>}
            <Home
              preview={{
                advisorOptions:workspace.advisorOptions, assigned:record?saved?.studentAdvisor:workspace.assignedAdvisor, linked:workspace.linked,autoEnroll:workspace.autoEnroll,
                profile: { fullName: saved?.fullName || name, studentId: saved?.studentId ?? "", studentAdvisor: (record?saved?.studentAdvisor:workspace.assignedAdvisor) || saved?.studentAdvisor || "" },
                initial: saved ? { ...saved, country:saved.country||(record?cfgsStudent(number).country:undefined), studentAdvisor:(record?saved.studentAdvisor:workspace.assignedAdvisor)||saved.studentAdvisor, previousGrades: [] } : undefined,
                authenticated: true,
                editableProfile: !record,
                separatePreviousResults: true,
                async save(submission,credits,country,schedule) {
                  const profile={...submission,teachingWeeks:schedule?.teachingWeeks??saved?.teachingWeeks,country:country??saved?.country,preferredName:saved?.preferredName,academicSession:saved?.academicSession,
                    courseAttendance:submission.courseAttendance.map(c=>({...c,credits:credits[c.courseCode],classesPerWeek:schedule?.classes[c.courseCode]}))};
                  const removed=saved?.courseAttendance.filter(old=>!profile.courseAttendance.some(c=>c.courseCode===old.courseCode))??[];
                  if(saved&&(removed.length||saved.semester!==profile.semester||saved.intakeYear!==profile.intakeYear)){
                    if(!window.confirm("Changing your term or removing courses changes the active attendance plans. Earlier results stay saved. Affected courses: "+(saved.semester!==profile.semester||saved.intakeYear!==profile.intakeYear?saved.courseAttendance:removed).map(c=>c.courseCode).join(", ")+". Continue?"))throw Error("Changes not saved. You can adjust your courses.");
                  }
                  if(record){setPractice({number,current:profile,results:workspace.results});showForm(false);return}
                  await client.studentPortal.saveCurrent.mutate(profile);
                  setWorkspace(prev => prev && { ...prev, current: profile });
                  setLoadAttempt(n=>n+1);setUpdated(true);
                  if(!saved && submission.semester!==semesterList[0]) setArea("results");
                  showForm(false);
                },
              }}
            />
            </section>}

            {identitySlot && createPortal(
              <div className="student-identity-header" data-overview={area==="overview"}>
                <div className="student-identity-text">
                  <strong>{saved?.fullName || name}</strong>
                  {saved && <small>{saved.studentId} · {saved.semester} · Year {studyYearForSemester(saved.semester)}</small>}
                  {saved && <small>{saved.programme}</small>}
                </div>
              <StudentInbox linked={!!record||workspace.linked} demo={record?number:undefined} key={"inbox-"+(demo?number:id)} id={id} client={client} record={record} updates={prefs.updates} bookings={prefs.bookings} previews={prefs.previews} visit={(dest,page)=>{setArea(dest);if(page)targetAdvisor({page})}}/>

                <button className="sdb-edit-btn" type="button" onClick={()=>showForm(true)}>
                  {saved?"Edit semester":"Set up profile"}
                </button>
              </div>, identitySlot)}
            {createPortal(<div className="student-bottom-copilot"><StudentAssistant lockRecords={prefs.lockRecords} key={"copilot-"+(demo?number:"personal")} client={client} demo={demo?number:undefined} /></div>, document.body)}
            {!editing && <motion.div
              key={area}
              className="student-page-content"
              initial={reducedMotion || prefs.reduced ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            >
            {area==="advisor" && <h1 className="student-area-heading">My advisor</h1>}
            {saved&&!workspace.assignedAdvisor&&<p role="status" className="student-empty">{workspace.linked||workspace.autoEnroll?"Edit your semester and select an advisor to connect your records.":"Preview only. Use your verified university email to connect with an advisor."}</p>}
            {!demo && saved && area!=="attendance" && <AttendanceNotice accountId={id} client={client} revision={JSON.stringify([workspace.current,workspace.results])} open={()=>setArea("attendance")}/>}
            {/* ── Notice ───────────────────────────────────────── */}
            {updated && (
              <p className="student-notice" role="status">
                Semester saved.{" "}
                {hasPrevious && <a href="#previous-results">View previous results <ArrowDown size={16} aria-hidden="true" /></a>}
              </p>
            )}

            {saved&&(area==="overview"||area==="results")&&<div className="sdb-section">
              {trial&&demo&&<div className="demo-dock">Practice changes · Only shown in Overview, Academics and Settings. Predictions use the original dataset.
                <button onClick={()=>setPractice(null)}>Reset practice</button></div>}
              <AcademicDesk key={saved.studentId+area+academicTab} current={saved} client={client} records={priorResults} demo={record} owner={id} profileImageUrl={profileImageUrl}
                home={area==="overview"} tab={academicTab} change={tab=>{setArea("results");selectTab(tab)}} visit={setArea}
                edit={()=>showForm(true)} missing={missingSemesters} follow={workspace.sharedActions.find(x=>!x.completedAt)?.action}/>
            </div>}

            {area==="settings" && <div className="sdb-section"><StudentSettings key={preferenceId} id={preferenceId} current={record&&saved?{...saved,country:saved.country||cfgsStudent(number).country}:saved} demo={!!record} edit={()=>showForm(true)} prefs={prefs} change={changePrefs} advisor={workspace.assignedAdvisor} openSharing={()=>setArea("achievements")}/></div>}
            {area==="attendance" && <div className="sdb-section">
              {record ? <DemoAttendance key={number} owner={"demo-"+number} client={client} current={record.current} history={record.history}/> : <StudentProgress client={client} accountId={id} revision={JSON.stringify(workspace.current)} view="attendance"/>}
            </div>}
            {/* ── ANALYTICS ────────────────────────────────────── */}
            {area === "results" && academicTab==="Trends" && (
              <div className="sdb-section">
                <StudentAnalytics current={workspace.current} results={Object.fromEntries(priorResults)} />
              </div>
            )}

            {/* ── SUPPORT ──────────────────────────────────────── */}
            {area === "support" && (
              <div className="sdb-section">
                {record ? <DemoProgress client={client} data={record} number={number} detailed/> :
                <StudentProgress client={client} accountId={id} revision={JSON.stringify([workspace.current, workspace.results])} />}
              </div>
            )}

            {/* ── RESULTS ──────────────────────────────────────── */}
            {area === "results" && !saved && <button className="sdb-edit-btn" onClick={()=>showForm(true)}>Set up your semester</button>}
            {area === "results" && saved && academicTab==="Past results" && (
              <div className="sdb-section aiu-results-wrap past-results-import" id="past-result-import">
                {!hasPrevious && <p>Semester 1 has no previous results to add.</p>}
                <h2><FileUp size={18} aria-hidden="true" /> Add or update a result sheet</h2>
                {demo&&hasPrevious&&<p>Practice import · Use a fictional sheet for {saved.studentId}. Your changes stay in this view until reset or reload. Predictions keep using the seeded record.</p>}
                {hasPrevious && (
                  <label className="aiu-results-year">
                    Fallback academic year if the PDF has none
                    <select value={resultYear} onChange={e => {
                      const next = e.target.value;
                      setAcademicYear(next);
                      try { sessionStorage.setItem(key + ":result-year", next); } catch { /* ignore */ }
                    }}>
                      {yearOptions.map(v => <option key={v}>{v}</option>)}
                    </select>
                  </label>
                )}
                {hasPrevious && <PreviousResults
                  key={saved.studentId+saved.semester+String(!!trial)}
                  remote={{
                    records: workspace.results,
                    async save(y, s, result, confirmedPeriod, replace) {
                      if(result.studentId&&result.studentId.toUpperCase()!==saved.studentId.toUpperCase())throw Error("Check the student ID on this sheet.");
                      if(record){setPractice({number,current:saved,results:{...workspace.results,[y+" "+s]:{...result,gpa:result.gpa??""}}});return}
                      await client.studentPortal.savePrevious.mutate({ year: y, semester: s, result, confirmedPeriod, replace });
                      const normalised = { ...result, gpa: result.gpa ?? "" };
                      setWorkspace(prev => prev && { ...prev, results: { ...prev.results, [y + " " + s]: normalised } });
                    },
                  }}
                  year={resultYear}
                  semester={saved.semester}
                />}
              </div>
            )}

            {/* ── ACHIEVEMENTS ─────────────────────────────────── */}
            {area === "achievements" && (
              <div className="sdb-section">
                <header className="student-immersive-header">
                  <h1 className="sr-only">Achievements</h1>
                  <div ref={setGalleryHeader} className="student-header-scene" />
                </header>
                <StudentAchievements key={record?"sample-"+number:id} demo={record?number:undefined} client={client} accountId={id} galleryHeader={galleryHeader} />
              </div>
            )}

            {/* ── ADVISOR ──────────────────────────────────────── */}
            {area === "advisor" && (
              <div className="sdb-section">
                {(record||workspace.linked) && saved ? <AdvisorDesk target={advisorTarget} key={record?number:id} client={client} owner={id} advisor={workspace.assignedAdvisor||saved.studentAdvisor} demo={record?number:undefined} runs={record?.runs} current={record?.current??saved} attendance={()=>setArea("attendance")} /> :
                  <div className="sdb-card"><h2>Connect with your advisor</h2><p>Choose your advisor in your current semester details to start booking meetings.</p><button className="hy-btn" onClick={()=>showForm(true)}>Edit semester</button></div>}
                {!record && <details open={advisorTarget?.page==="Support"||undefined} className="sdb-card"><summary>Formal support requests</summary><StudentProgress client={client} accountId={id} revision={JSON.stringify(workspace.current)} view="advisor"/></details>}
              </div>
            )}
            </motion.div>}
          </motion.main>
      </AnimatePresence>

    </>
  );
}

export default function SignedInStudent() {
  const { user } = useUser();
  if (!user) return <p className="portal-access" role="status">Loading your student workspace…</p>;
  return <StudentWorkspace key={user.id} id={user.id} name={user.fullName ?? ""} profileImageUrl={user.imageUrl} />;
}
