import {academic} from "../server/demoAcademic";
import "dotenv/config";
import {Pool} from "pg";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {z} from "zod";
const read=(file:string)=>JSON.parse(readFileSync("ml/synthetic_data/"+file+".json","utf8"));
const term=z.object({attendance:z.number().min(0).max(100),gpa:z.number().min(0).max(4),courses:z.array(z.object({code:z.string(),name:z.string(),grade:z.string(),credits:z.number()})).min(1)});
const students=z.array(z.object({student_id:z.string(),programme:z.string(),intake_year:z.number(),semester_1:term,semester_2:term})).min(1).parse(read("students_full"));
const assigned=new Map<string,string>();
for(const [email,ids] of Object.entries(read("advisor_assignments") as Record<string,string[]>)){
 for(const id of ids){
 if(assigned.has(id))throw Error("Duplicate assignment");
 assigned.set(id,"syn-"+createHash("sha256").update(email).digest("hex").slice(0,12));
 }}
if(students.length!==500)throw Error("Expected 500 students");
if(new Set(students.map(s=>s.student_id)).size!==students.length||assigned.size!==students.length)throw Error("Inconsistent student keys");
const pool=new Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.DATABASE_SSL==="disable"?false:{rejectUnauthorized:true}});
const db=await pool.connect();
try{
 await db.query("begin");
 await db.query("create table if not exists aiu_demo_v2 (id text primary key, advisor text not null, payload jsonb not null)");
 let inserted=0;
 for(const s of students){
 const id=assigned.get(s.student_id);
 if(!id)throw Error("Missing advisor");
 const result=await db.query("insert into aiu_demo_v2 values ($1,$2,$3) on conflict(id) do nothing",[s.student_id,id,academic(s)]);
 inserted+=result.rowCount??0;
 if(!result.rowCount&&!(await db.query("select 1 from aiu_demo_v2 where id=$1 and advisor=$2 and payload=$3::jsonb",[s.student_id,id,academic(s)])).rowCount)throw Error("Dataset changed. Review before replacing.");
 }
 const counts=(await db.query("select count(*) total,count(distinct advisor) advisors,count(r.id) matching_roster from aiu_demo_v2 d left join student_roster r on r.id=d.id and r.advisor_id=d.advisor")).rows[0];
 if(Number(counts.total)!==students.length)throw Error("Unexpected demo records");
 await db.query("commit");console.log({inserted,...counts});
} catch(error){await db.query("rollback");throw error} finally{db.release();await pool.end()}
