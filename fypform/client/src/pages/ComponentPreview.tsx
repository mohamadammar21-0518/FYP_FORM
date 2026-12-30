import DataTable from '@/components/DataTable';
import {useState} from 'react';
import { WorkspaceShell } from '@/components/ProductShell';
export default function ComponentPreview(){
 const [rows,setRows]=useState(32),[selected,setSelected]=useState<number>();
 const [area,setArea]=useState('Overview');
 const navigation=new URLSearchParams(location.search).get('navigation');
 if(navigation)return <WorkspaceShell enabled><main className="admin-shell">
  <h1>Navigation verification</h1>
  {navigation==='advisor'?<><h2>Assigned students</h2><p>Fictional advisor navigation example.</p><div style={{height:1000}}/><h2>Meeting follow-ups</h2><div style={{height:1000}}/></>:
  <><nav className={navigation==='admin'?'admin-console-nav':'workspace-tabs'} aria-label="Fixture workspace pages">
   {['Overview','Records','Support'].map(label=><button key={label} aria-current={navigation==='student'&&area===label?'page':undefined} aria-pressed={navigation==='admin'?area===label:undefined} onClick={()=>setArea(label)}>{label}</button>)}
  </nav>{['Overview','Records','Support'].map(label=><section hidden={area!==label} key={label}><h2>{label} content</h2><p>Fictional {label.toLowerCase()} page.</p></section>)}</>}
 </main></WorkspaceShell>;
 return <main className="admin-shell product-content"><h1>Interactive component verification</h1><button onClick={()=>setRows(2)}>Reduce dataset</button><DataTable aria-label="Test records"><thead><tr><th>Name</th><th>Score</th><th>Action</th></tr></thead><tbody>{Array.from({length:rows},(_,i)=><tr key={i}><td>Student {i+1}</td><td>{i+1}</td><td><button onClick={()=>setSelected(i+1)}>Open {i+1}</button></td></tr>)}</tbody></DataTable>{selected&&<p role="status">Opened record {selected}</p>}</main>;
}
