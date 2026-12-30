import {useConsultations} from "./Consultations";
import { useState } from "react";
import { Bell, ChevronRight, CircleCheck } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { trpc } from "@/lib/trpc";

type Client = ReturnType<typeof trpc.createClient>;
type Replay = Awaited<ReturnType<Client["progress"]["cfgsReplay"]["query"]>>;
type Course = Replay["current"]["courseAttendance"][number];

export function Sections({names, selected, change}: {names:string[];selected:string;change:(s:string)=>void}) {
  return <nav className="student-sections" aria-label="Page sections">{names.map(name=>
    <button key={name} aria-current={selected===name?"page":undefined} onClick={()=>change(name)}>{name}</button>)}</nav>
}

export function CourseList({courses}:{courses:Course[]}) {
  return <section className="portal-sheet"><h3>Attendance by course</h3>
    {courses.map(course=>{
      const rate=course.attendancePercentage;
      return <div className="portal-course" key={course.courseCode}>
        <div className="portal-line"><strong>{course.courseName}</strong><span>{rate==null?"Not recorded":rate+"%"}</span></div>
        <small>{course.courseCode}</small>
        {rate!=null && <meter aria-label={course.courseName} value={rate} min={0} max={100} low={80} optimum={100}/>}
      </div>
    })}
  </section>
}

export function WeeklyGrid({history}:{history:Replay["history"]}) {
  const rows=[...history].reverse();
  const codes=Array.from(new Set(rows.flatMap(r=>r.courses.map(c=>c.code))));
  return <section className="portal-sheet"><h3>Weekly attendance</h3>
    <p>Reported percentages by teaching week. The attendance target is 80%.</p>
    {!rows.length && <p>No weekly records yet. Log your first week to see it here.</p>}
    {codes.map(code=><div key={code} className="portal-course"><strong>{code}</strong>
      <div className="week-cells">{rows.map(row=>{
        const rate=row.courses.find(c=>c.code===code)?.attendance;
        return <div key={row.week} title={row.date} data-level={rate==null?"missing":rate<80?"low":"ok"}>
          <small>Week {row.week}</small><strong>{rate==null?"—":rate+"%"}</strong><small>{row.date}</small>
        </div>
      })}</div></div>)}
  </section>
}

export const initialPrefs={large:false,contrast:false,reduced:false,updates:true,bookings:true,previews:false,lockRecords:false};
export function loadPrefs(id:string){
  try{return {...initialPrefs,...JSON.parse(localStorage.getItem("portal-display:"+id)??"{}")} as typeof initialPrefs}
  catch{return initialPrefs}
}

export function StudentInbox({id,record,client,updates,bookings,previews,visit,demo,linked}:{demo?:number;linked:boolean;id:string;record?:Replay;client:Client;updates:boolean;bookings:boolean;previews:boolean;visit:(area:"attendance"|"advisor",target?:string)=>void}){
  const [open,setOpen]=useState(false);
  const query=useQuery({queryKey:["portal-inbox",id],enabled:!record,queryFn:()=>client.progress.mine.query(),refetchInterval:30000});
  const latest=(record?record.history:query.data?.weekly)?.[0];
  const alerts=latest?.courses.filter(c=>c.streak>=2||c.forecastStreak>=2)??[];
  const replies=updates&&!record?query.data?.requests.filter(r=>r.response)??[]:[];
  const feed=useConsultations(client,{role:"student",demo},linked);
  const unread=feed.data?.messages.filter(m=>!m.studentRead&&(m.kind==="weekly"|| (m.kind==="message"?updates:bookings)))??[];
  const count=alerts.length+replies.length+unread.length;
  return <div className="portal-inbox"><button aria-label={"Notifications, "+count+" updates"} aria-expanded={open} onClick={()=>setOpen(!open)}><Bell size={20}/>{count>0&&count}</button>
    {open&&<div className="portal-sheet"><h3>Notifications</h3>
      {!record&&query.isError?<button onClick={()=>void query.refetch()}>Retry loading updates</button>:!count&&<p>{!record&&query.isPending?"Loading…":"No current updates."}</p>}
      {unread.map(m=><button key={m.id} className="portal-line" onClick={()=>{visit("advisor",m.kind==="weekly"?"Recovery":m.kind==="message"?"Messages":"Inbox");setOpen(false)}}>{m.kind==="message"?"New advisor message":previews?(m.kind==="weekly"?"Weekly review update":"Appointment update"):m.body}<ChevronRight/></button>)}
      {alerts.map(c=><button key={c.code} className="portal-line" onClick={()=>{visit("attendance");setOpen(false)}}>{previews?"Attendance update":c.code+" · Review attendance for week "+latest?.week}<ChevronRight/></button>)}
      {replies.map(r=><button className="portal-line" key={r.id} onClick={()=>{visit("advisor","Support");setOpen(false)}}><CircleCheck/>Advisor response · {new Date(r.createdAt).toLocaleDateString()}</button>)}
    </div>}</div>
}
