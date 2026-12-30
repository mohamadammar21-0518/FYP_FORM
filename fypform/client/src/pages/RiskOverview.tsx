import Cohort from "./Cohort";
import {useEffect, useState} from 'react';
import {trpc} from '@/lib/trpc';
import DataTable from '@/components/DataTable';
import './risk.css';
export function RiskOverview({admin=false,demo=false,onSelect}:{admin?:boolean;demo?:boolean;onSelect?:(id:string)=>void}){
 const advisor=trpc.progress.advisorRisk.useMutation();
 const university=trpc.progress.adminRisk.useMutation();
 const query=admin?university:advisor;
 const [checked,check]=useState(false),[filter,setFilter]=useState('all');
 const run = advisor.mutate;
 useEffect(() => {
   if (demo) run({confirmedComplete:true});
 }, [demo, run]);
 const rows=query.data??[];
 const scored=rows.filter(r=>r.score!==null);
 const visible=rows.filter(r=>filter==='all'||(filter==='review'?r.review:filter==='missing'?r.score===null:r.model===filter));
 return <>{!demo && <Cohort mode={admin?"admin":"advisor"}/>}<details className="risk-panel" open={demo}><summary>{demo ? "CFGS · Prediction scores for simulated students" : "Linked student records · Run individual cohort estimates"}</summary>
 <p>Semester 2 only · {admin?'University roster':'Assigned students'}. Synthetic scores estimate difficulty. UCI scores estimate incomplete units. Compare scores within one model. Neither model has been validated at AIU.</p>
 {!demo && <label><input type="checkbox" checked={checked} onChange={e=>{check(e.target.checked);query.reset()}} disabled={query.isPending}/> I have checked the eligible Semester 1 sheets for all enrolled courses and final outcomes.</label>}
 <button disabled={(!demo&&!checked)||query.isPending} onClick={()=>query.mutate({confirmedComplete:true})}>{query.isPending?'Calculating…':query.data?'Refresh estimates':'Run roster estimates'}</button>
 {query.error&&<p role="alert">{query.error.message}</p>}
 {query.data&&(demo||checked)&&<><p role="status"><strong>{rows.filter(r=>r.review).length} suggested for review</strong> · {scored.length} scored · {rows.length-scored.length} unavailable · {rows.length} students</p>
 <label>Show <select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All students</option><option value="review">Suggested for review</option><option>Synthetic</option><option>UCI</option><option value="missing">Unavailable</option></select></label>
 <DataTable aria-label="Roster research estimates"><thead><tr><th>Student</th><th>Semester</th><th>Model</th><th>Score</th><th>Review status</th></tr></thead><tbody>{visible.map(r=><tr key={r.id}><td>{onSelect?<button onClick={()=>onSelect(r.id)}>{r.name} · {r.id}</button>:r.name+' · '+r.id}</td><td>{r.semester}</td><td>{r.model}</td><td>{r.score===null?'—':(100*r.score).toFixed(1)+'%'}</td><td data-review={r.review}>{r.reason}</td></tr>)}</tbody></DataTable></>}
 </details></>
}
