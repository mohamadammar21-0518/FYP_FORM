import {IntakeFields} from "@/components/IntakeFields";
import { scheduledClasses } from "@shared/attendancePlan";
import {countries} from "@shared/studentCountry";
import {useEffect,useRef,useState} from "react";
import {useUser} from "@clerk/react";
import {useQuery} from "@tanstack/react-query";
import {motion} from "framer-motion";
import {ArrowRight,Check,Plus,Trash2} from "lucide-react";
import {trpc} from "@/lib/trpc";
import {blankCourse,saveProfile,type SetupDraft} from "@shared/setup";
import {reviewedResultSchema} from "@shared/studentPortal";
import {schoolList,semesterList,semesterLabel,intakeList,formatIntake} from "@shared/courses";
import PreviousResults from "./PreviousResults";
import "./setup.css";

type Client=ReturnType<typeof trpc.createClient>;
type Props={client:Client;advisors:string[];assigned:string|null;finish:()=>void};
const labels=["Your profile","This semester","Previous results","Review"];
const sessions=Array.from(new Set(intakeList.map(x=>formatIntake(x).slice(0,9))));
const foundation=["English","Mathematics","Study Skills","Computing Basics","Communication","Critical Thinking","Academic Writing"];
const suggestions=foundation.map((name,i)=>({name,code:"CFG"+(i<4?100+i:196+i)}));

export default function StudentSetup(props:Props){
 const {user}=useUser();
 const draft=useQuery({queryKey:["setup",user?.id],queryFn:()=>props.client.studentPortal.draft.query(),retry:false,gcTime:0});
 if(draft.isError)return <section className="portal-access" role="alert">Your draft could not be loaded. <button onClick={()=>void draft.refetch()}>Retry</button></section>;
 if(!user||draft.isPending)return <div className="portal-skeleton" role="status">Opening your setup…</div>;
 const email=user.primaryEmailAddress?.emailAddress??"";
 const mailbox=email.split("@")[0].toUpperCase();
 return <Wizard {...props} email={email} initial={draft.data??{
  fullName:user.fullName??"",studentId:/^(AIU)?[0-9]{8}$/.test(mailbox)?"AIU"+mailbox.slice(-8):"",preferredName:"",country:"",
  intakeYear:"",semester:"Semester 1",academicSession:"",school:schoolList[0].name,programme:"",
  studentAdvisor:props.assigned??"",step:0,courses:[blankCourse],results:{}
 }}/>;
}
export function SetupWalkthrough(props:Props){
 return <Wizard {...props} preview email="Demo account" initial={{
   fullName:"Alya Hana binti Amir",studentId:"AIU00000001",preferredName:"",country:"",
   intakeYear:"2025/2026 October",semester:"Semester 2",academicSession:"2025/2026",
   school:schoolList[0].name,programme:"Foundation in Computing",studentAdvisor:props.advisors[0]??"",
   step:0,courses:[{...blankCourse,code:"CFG200",name:"Communication",credits:"3"}],results:{}
 }}/>;
}
function Wizard({initial,email,client,advisors,assigned,finish,preview=false}:Props&{initial:SetupDraft;email:string;preview?:boolean}){
 const [d,set]=useState(initial);
 const [error,fail]=useState("");
 const [busy,lock]=useState(false);
 const [status,note]=useState("Draft saves when you continue");
 const panel=useRef<HTMLDivElement>(null);
 const change=(patch:Partial<SetupDraft>)=>{set(old=>({...old,...patch}));note("Unsaved changes");fail("")};
 const previous=semesterList.slice(0,semesterList.indexOf(d.semester));
 const steps=previous.length?[0,1,2,3]:[0,1,3];
 const heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{heading.current?.focus({preventScroll:true});window.scrollTo(0,0)},[d.step]);
 async function persist(next:SetupDraft){
   if(preview){set(next);return}
   await client.studentPortal.saveDraft.mutate(next);
   set(next);note("Draft saved to your account");
 }
 function payload(){
   if(!d.country?.trim())throw Error("Choose or enter your country of origin.");
   const plans=d.courses.filter(c=>c.total||c.held||c.attended||c.classesPerWeek).map(c=>{
     const total=c.classesPerWeek?scheduledClasses(Number(d.teachingWeeks??14),Number(c.classesPerWeek)):Number(c.total);
     if(!total||!c.held||!c.attended||+c.attended>+c.held||+c.held>total)
       throw Error("For "+c.code+", enter attended ≤ held ≤ scheduled, or leave all three blank.");
     return {courseCode:c.code.trim().toUpperCase(),unit:"classes",confirmed:true,total,throughWeek:Number(d.throughWeek??0), ...(c.classesPerWeek?{teachingWeeks:Number(d.teachingWeeks??14),classesPerWeek:Number(c.classesPerWeek)}:{}),held:+c.held,attended:+c.attended,
       date:new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kuala_Lumpur"}).format(new Date())};
   });
   const parsed=saveProfile.safeParse({...d,gpa:null,cgpa:null,setup:{plans,results:d.results},
    courseAttendance:d.courses.map(c=>({courseCode:c.code,courseName:c.name,credits:c.credits?+c.credits:undefined,attendancePercentage:+c.held?+c.attended/+c.held*100:null}))});
   if(!parsed.success)throw Error(parsed.error.issues[0].message);
   return parsed.data;
 }
 async function move(next:number){
   if(busy)return;
   fail("");
   if(next>d.step){
    for(const field of panel.current?.querySelectorAll<HTMLInputElement>("input,select")??[]){
     if(d.step!==2&&!field.reportValidity())return;
    }
    if(!d.fullName.trim())return fail("Enter your registered name.");
    if(d.step===1&&d.academicSession<formatIntake(d.intakeYear).slice(0,9))return fail("Your current session cannot precede your intake.");
   }
   lock(true);
   try{
     if(next>d.step&&d.step>0)payload();
     if(next===4){
       const submission=payload();
       if(preview){finish();return}
       try{await client.studentPortal.saveCurrent.mutate(submission)}
       catch(e){
         if(!(e instanceof Error&&e.message.includes("finish linking Clerk")))throw e;
         const {setup,...retry}=submission;
         await client.studentPortal.saveCurrent.mutate(retry);
       }
       finish()
     }
     else await persist({...d,step:next});
   }catch(e){fail(e instanceof Error?e.message:"Unable to save. Try again.")}
   finally{lock(false)}
 }
 const school=schoolList.find(s=>s.name===d.school);
 const term=semesterLabel(d.semester);
 const course=(i:number,patch:Partial<typeof blankCourse>)=>change({courses:d.courses.map((c,j)=>j===i?{...c,...patch}:c)});
 return <main className="setup-shell">
  <aside><small>AIU / STUDENT SUCCESS</small><h2>Set up your workspace</h2>
   <nav aria-label="Setup steps">{steps.map((s,i)=><button key={s} disabled={busy||s>=d.step} aria-current={s===d.step?"step":undefined} onClick={()=>void move(s)}><b>{s<d.step?<Check size={16}/>:i+1}</b>{labels[s]}</button>)}</nav>
   <p>{preview?"Practice with sample details. Nothing is sent to an advisor.":"Your advisor sees your records only after you finish setup."}</p>
  </aside>
  <section>{preview&&<div className="setup-meta">Demo only · Changes are discarded on exit<button onClick={finish}>Exit setup</button></div>}<div className="setup-meta"><span>Step {steps.indexOf(d.step)+1} of {steps.length}</span>{!preview&&<span role="status">{busy?"Saving…":status}</span>}</div>
   <progress max={steps.length} value={steps.indexOf(d.step)+1}/>
   <motion.div key={d.step} initial={{opacity:0}} animate={{opacity:1}} ref={panel}>
   <h1 tabIndex={-1} ref={heading}>{labels[d.step]}</h1>
   <fieldset disabled={busy}>
   {d.step===0&&<>
    <p>{preview?"Sample student · Use fictional details only":<>Signed in as <strong>{email}</strong></>}</p>
    <div className="setup-grid">
    <label>Registered name<input required maxLength={150} value={d.fullName} onChange={e=>change({fullName:e.target.value})}/></label>
    <label>Country of origin (required)<input required list="origin-options" maxLength={90} placeholder="Choose or enter your country" value={d.country??""} onChange={e=>change({country:e.target.value})}/><datalist id="origin-options">{countries.map(c=><option key={c} value={c}/>)}</datalist></label>
    <label>Preferred name (optional)<input maxLength={60} value={d.preferredName} onChange={e=>change({preferredName:e.target.value})}/></label>
    <label>Student ID<input required pattern="AIU[A-Z0-9]{8}" title="AIU followed by eight letters or digits" placeholder="AIU12345678" maxLength={11} value={d.studentId} onChange={e=>change({studentId:e.target.value.trim().toUpperCase()})}/></label>
    <IntakeFields value={d.intakeYear} onChange={value=>change({intakeYear:value})}/>
    <label className="wide">School<select required value={d.school} onChange={e=>change({school:e.target.value,programme:""})}>{schoolList.map(s=><option key={s.name}>{s.name}</option>)}</select></label>
    <label>Programme<select required value={d.programme} onChange={e=>change({programme:e.target.value})}><option value="">Choose programme</option>{school?.programmes.map(x=><option key={x}>{x}</option>)}</select></label>
    <label>Academic advisor<select required disabled={!!assigned} value={assigned||d.studentAdvisor} onChange={e=>change({studentAdvisor:e.target.value})}><option value="">Choose advisor</option>{Array.from(new Set(assigned?[assigned]:advisors)).map(x=><option key={x}>{x}</option>)}</select></label>
    </div>
    {!assigned&&!advisors.length&&<p role="alert">No advisors available. Save this draft and try again later.</p>}
   </>}
   {d.step===1&&<>
    <div className="setup-grid">
    <label>Academic session<select required value={d.academicSession} onChange={e=>change({academicSession:e.target.value})}><option value="">Choose session</option>{sessions.map(x=><option key={x}>{x}</option>)}</select></label>
    <label>Year and semester<select value={d.semester} onChange={e=>{
     const s=semesterList[e.target.selectedIndex];
     if(Object.keys(d.results).some(k=>semesterList.indexOf(k.slice(10) as typeof s)>=semesterList.indexOf(s)))return fail("Remove later draft results before changing to an earlier semester.");
     change({semester:s})
    }}>{semesterList.map(s=><option key={s} value={s}>{semesterLabel(s)}</option>)}</select></label></div>
    <h2>Current courses</h2><label>Starting attendance counts include through week<input type="number" min="0" max="52" step="1" required value={d.throughWeek??"0"} onChange={e=>change({throughWeek:e.target.value})}/></label><p>Use 0 with zero starting counts. Weekly attendance after this week will be added automatically.</p><label>Teaching weeks in this semester<input type="number" min="1" max="52" step="1" required value={d.teachingWeeks??"14"} onChange={e=>change({teachingWeeks:e.target.value})}/></label><p>Normally 14 teaching weeks. Enter each course’s classes per week to calculate its semester total. Enter 0 held and 0 attended if classes have not started. Leave all attendance fields blank to add them later.</p>
    {d.school===schoolList[0].name&&<datalist id="cfgs-courses">{suggestions.map(s=><option key={s.code} value={s.code}>{s.name} (demo)</option>)}</datalist>}
    {d.courses.map((c,i)=><article key={i}>
      <div className="setup-meta"><strong>Course {i+1}</strong>{d.courses.length>1&&<button aria-label={"Remove course "+(i+1)} onClick={()=>change({courses:d.courses.filter((_,j)=>j!==i)})}><Trash2 size={16}/> Remove</button>}</div>
      <div className="setup-grid"><label>Course code<input required list="cfgs-courses" maxLength={18} value={c.code} onChange={e=>{const code=e.target.value.toUpperCase();course(i,{code,name:(d.school===schoolList[0].name?suggestions.find(s=>s.code===code)?.name:null)??c.name})}}/></label>
      <label>Course title<input required maxLength={150} value={c.name} onChange={e=>course(i,{name:e.target.value})}/></label></div>
      <label>Classes per week for {c.name||"this course"}<input type="number" min="1" max="50" step="1" value={c.classesPerWeek??""} onChange={e=>course(i,{classesPerWeek:e.target.value})}/></label>
      <div className="setup-counts">{(["credits","attended","held","total"] as const).map((key,j)=><label key={key}>{["Credits","Attended","Held","Scheduled"][j]}<input type="number" min={key==="credits"||key==="total"?1:0} max={key==="credits"?30:100000} readOnly={key==="total"&&!!c.classesPerWeek} value={key==="total"&&c.classesPerWeek?(scheduledClasses(Number(d.teachingWeeks??14),Number(c.classesPerWeek))??""):c[key]} onChange={e=>course(i,{[key]:e.target.value})}/></label>)}</div>
    </article>)}
    {d.courses.length<10&&<button onClick={()=>change({courses:[...d.courses,blankCourse]})}><Plus size={16}/> Add course</button>}
   </>}
   {d.step===2&&<>
    <p>Save each reviewed sheet to your draft, or continue and add it later in Academics. Missing grades won’t count as zero.</p>
    {previous.map(s=>{const key=Object.keys(d.results).find(k=>k.endsWith(" "+s));return <div className="setup-meta" key={s}>{semesterLabel(s)}{key?<button onClick={()=>{const results={...d.results};delete results[key];change({results})}}>Remove {key.slice(0,9)} draft</button>:<span>Add now or later</span>}</div>})}
    <PreviousResults key={Object.keys(d.results).join()} semester={d.semester} year={d.academicSession} remote={{records:d.results,async save(year,s,result){
     const checked=reviewedResultSchema.parse(result);
     if(checked.studentId&&checked.studentId.toUpperCase()!==d.studentId)throw Error("Student ID does not match your profile.");
     if(year>d.academicSession)throw Error("Check the result session against your current session.");
     const key=year+" "+s;
     if(Object.keys(d.results).some(k=>k!==key&&k.endsWith(" "+s)))throw Error("Remove the existing draft for this semester first.");
     lock(true);try{await persist({...d,results:{...d.results,[key]:checked}})}finally{lock(false)}
    }}}/>
   </>}
   {d.step===3&&<>
    <p>Check your details before creating your workspace.</p>
    <article><button onClick={()=>void move(0)}>Edit profile</button><h2>{d.fullName}</h2><p>{d.studentId} · {email}</p><p>{d.school} · {d.programme}</p><p>Intake {formatIntake(d.intakeYear)} · Advisor {d.studentAdvisor}</p></article>
    <article><button onClick={()=>void move(1)}>Edit semester</button><h2>{term} · {d.academicSession}</h2><p>{d.teachingWeeks??14} teaching weeks</p>{d.courses.map(c=><p key={c.code}>{c.code} · {c.name} {c.credits&&" · "+c.credits+" credits"} {(c.total||c.classesPerWeek)&&" · "+c.attended+" of "+c.held+" attended, "+(c.classesPerWeek?scheduledClasses(Number(d.teachingWeeks??14),Number(c.classesPerWeek)):c.total)+" scheduled"}</p>)}</article>
    {previous.length>0&&<article><button onClick={()=>void move(2)}>Edit results</button>{previous.map(s=><p key={s}>{semesterLabel(s)} · {Object.keys(d.results).find(k=>k.endsWith(" "+s))?.slice(0,9)??"Add later"}</p>)}</article>}
    <p>Your assigned advisor can review your academic records and attendance for advising. Estimates are experimental and do not determine exam eligibility.</p>
   </>}
   </fieldset></motion.div>
   {error&&<p role="alert">{error}</p>}
   <footer>{d.step>0&&<button disabled={busy} onClick={()=>void move(steps[steps.indexOf(d.step)-1])}>Back</button>}
   {!preview&&<button disabled={busy} onClick={()=>void move(d.step)}>Save draft</button>}
   <button disabled={busy} className="next" onClick={()=>void move(steps[steps.indexOf(d.step)+1]??4)}>{d.step===3?(preview?"Finish walkthrough":"Create workspace"):"Continue"} <ArrowRight size={16}/></button></footer>
  </section>
 </main>
}
