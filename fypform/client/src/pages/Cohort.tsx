import {useState} from "react";
import {trpc} from "@/lib/trpc";
import DataTable from "@/components/DataTable";
import {ResponsiveContainer,BarChart,Bar,Tooltip,XAxis,YAxis,CartesianGrid,Legend} from "recharts";
import "./cohort.css";
export default function Cohort({mode}:{mode:"admin"|"advisor"|"preview"}){
 const [open,toggle]=useState(true);
 const [selected,select]=useState(""),[only,limit]=useState(false);
 const [year,Y]=useState(""),[course,C]=useState(""),[group,G]=useState(""),[term,T]=useState("2");
 const hook=mode==="admin"?trpc.progress.demoAdmin:mode==="advisor"?trpc.progress.demoAdvisor:trpc.progress.demoPreview;
 const q=hook.useQuery(undefined,{enabled:open,retry:false});
 const all=q.data??[];
 const rows=all.filter(r=>(!only||r.review)&&(!year||String(r.year)===year)&&(!course||course===r.programme)&&(!group||group===r.group));
 const detail=rows.find(r=>r.id===selected);
 const n=rows.length;
 const flagged=rows.filter(r=>r.review).length;
 const g=term==="2"?"g2":"g1",a=term==="2"?"a2":"a1";
 const avg=(key:"g1"|"g2"|"a1"|"a2")=>rows.reduce((sum,r)=>sum+r[key],0)/n;
 const low=rows.filter(r=>r[a]<80).length;
 const bands=[0,2,2.5,3,3.5].map((x,i,arr)=>{
 const end=arr[i+1]??5;
 const count=(k:"g1"|"g2")=>rows.filter(r=>r[k]>=x&&r[k]<end).length;
 return {range:end===5?"3.5–4":x+"–<"+end,"Semester 1":count("g1"),"Semester 2":count("g2")};
 });
 return <section className="cohort" data-preview={mode==="preview"}>
 <header><div><small>SYNTHETIC DATA / TWO SEMESTERS</small><h2>Academic outlook</h2></div>
 <button aria-expanded={open} onClick={()=>toggle(!open)}>{open?"Close explorer":"Explore demo data"}</button></header>
 {open&&<><p>{mode==="advisor"?"Demo group "+(all[0]?.group??"")+" · Separate from your assigned students. ":""}Semester 2 difficulty scores use Semester 1 results and attendance. These synthetic estimates are for demonstration only.</p>
 {q.isLoading?<p role="status">Loading cohort…</p>:q.error?<p role="alert">Couldn’t load the cohort. <button onClick={()=>void q.refetch()}>Retry</button></p>:!all.length?<p>No synthetic cohort available for this workspace.</p>:<>
 <div className="filters">{([["Intake",year,Y,"year"],["Programme",course,C,"programme"],["Advisor group",group,G,"group"]] as const).map(([label,v,set,k])=><label key={k}>{label}<select value={v} onChange={e=>set(e.target.value)}><option value="">All</option>{[...new Set(all.map(r=>String(r[k])))].sort().map(x=><option key={x}>{x}</option>)}</select></label>)}
 <label>Reporting period<select value={term} onChange={e=>T(e.target.value)}><option value="1">Semester 1</option><option value="2">Semester 2</option></select></label>
 <button onClick={()=>{Y("");C("");G("");T("2");limit(false);select("")}}>Reset filters</button></div>
 <label className="review-filter"><input type="checkbox" checked={only} onChange={e=>limit(e.target.checked)}/> Review suggested only</label>
 {!n?<p role="status">No students match these filters.</p>:<>
 <div className="figures">{[["Students",n,"of "+all.length+" available"],["Mean CGPA",(rows.reduce((v,r)=>v+(term==="1"?r.first:r.second).cgpa,0)/n).toFixed(2),"GPA "+avg(g).toFixed(2)],["Mean attendance",avg(a).toFixed(1)+"%","across students"],["Review suggested",flagged,"S2 score ≥ "+(rows[0].threshold*100).toFixed(2)+"%"]].map(([label,v,detail])=><article key={label}>{label}<strong>{v}</strong><small>{detail}</small></article>)}</div>
 <div className="visuals"><article><h3>GPA distribution · students</h3>
 <ResponsiveContainer width="100%" height={248}><BarChart data={bands} margin={{left:-22,right:6}}><CartesianGrid vertical={false} stroke="#e5eaf0"/><XAxis dataKey="range" fontSize={11}/><YAxis allowDecimals={false} fontSize={11}/><Tooltip/><Legend/><Bar dataKey="Semester 1" fill="#4662aa" radius={[4,4,0,0]}/><Bar dataKey="Semester 2" fill="#087e73" radius={[4,4,0,0]}/></BarChart></ResponsiveContainer></article>
 <article><h3>Attendance · semester {term}</h3><div className="ring" style={{background:"conic-gradient(#b85222 "+100*low/n+"%,#087e73 0)"}}><strong>{(100*(n-low)/n).toFixed(1)}%</strong></div><p>{n-low} at or above 80% · {low} below</p><p>Mean change from S1 to S2 · {(avg("a2")-avg("a1")).toFixed(1)} percentage points</p></article></div>
 {detail&&<article className="record-view"><button onClick={()=>select("")}>Close record</button><h3>{detail.id} · {detail.programme}</h3>
 <p>Semester 2 score {(100*detail.score).toFixed(2)}% · {detail.first.passed} of {detail.first.courses.length} courses passed in S1 · {detail.first.attendance}% attendance · GPA {detail.first.gpa.toFixed(2)}</p>
 <div>{[detail.first,detail.second].map((t,i)=><section key={i}><h4>Semester {i+1} · GPA {t.gpa.toFixed(2)} · CGPA {t.cgpa.toFixed(2)}</h4>{t.courses.map((c,j)=><p key={j}>{c.code} · {c.name} · {c.credits} credits <b>{c.grade}</b></p>)}</section>)}</div></article>}
 <h3>Student comparison · {n} records</h3>
 <DataTable aria-label="Synthetic cohort"><thead><tr><th>Student</th><th>S2 risk</th><th>Review</th><th>CGPA</th><th>Programme</th><th>GPA S1</th><th>GPA S2</th><th>Attendance S{term}</th><th>Attendance status</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td><button onClick={()=>{select(r.id);requestAnimationFrame(()=>document.querySelector(".record-view")?.scrollIntoView({block:"center"}))}}>{r.id}</button></td><td>{(100*r.score).toFixed(2)}%</td><td><span data-low={r.review}>{r.review?"Suggested":"Below threshold"}</span></td><td>{(term==="1"?r.first:r.second).cgpa.toFixed(2)}</td><td>{r.programme}</td><td>{r.g1.toFixed(2)}</td><td>{r.g2.toFixed(2)}</td><td>{r[a]}%</td><td><span data-low={r[a]<80}>{r[a]<80?"Review":"At target"}</span></td></tr>)}</tbody></DataTable></>}
 </>}</>}</section>
}