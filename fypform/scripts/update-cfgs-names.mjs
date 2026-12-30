import pg from "pg";
import names from "../shared/cfgs-names.json" with {type:"json"};
if(names.length!==80||new Set(names).size!==80)throw Error("Expected 80 distinct identities");
const db=new pg.Client({connectionString:process.env.DATABASE_URL});
await db.connect();
try{
 await db.query("BEGIN");
 for(const [i,name] of names.entries()){
 const suffix=String(i+1).padStart(3,"0");
 const id="AIUCFGS0"+suffix;
 const account="demo-cfgs-student-"+suffix;
 const old="CFGS Demo Student "+suffix;
 const updated=await db.query(`UPDATE student_roster SET name=$1 WHERE id=$2 AND name IN ($1,$3)
 AND advisor_id LIKE 'demo-cfgs-%' AND EXISTS (SELECT 1 FROM clerk_student_records WHERE clerk_user_id=$4 AND verified_student_id=$2 AND period='current')`,[name,id,old,account]);
 if(updated.rowCount!==1)throw Error("Unexpected demo assignment: "+id);
 await db.query(`UPDATE clerk_student_records SET data=data::jsonb || CASE WHEN period='current' THEN jsonb_build_object('fullName',$1::text,'preferredName',split_part($1::text,' ',1)) ELSE jsonb_build_object('studentName',$1::text) END
 WHERE clerk_user_id=$2 AND verified_student_id=$3 AND (CASE WHEN period='current' THEN data->>'fullName' ELSE data->>'studentName' END)=$4`,[name,account,id,old]);
 }
 // Clean historical test prefixes only for matched synthetic students and advisors.
 for (const [table, owner, advisor, fields] of [
   ["consultations","student","advisor",["topic","details"]],
   ["portal_events","student","advisor",["body"]],
   ["advisor_meetings","student_id","advisor_id",["notes","follow_up"]],
 ]) {
   for (const field of fields) {
     await db.query(`UPDATE ${table} t SET ${field}=replace(replace(t.${field},r.name||'Demo ·',r.name||' ·'),r.name||'Demo -',r.name||' -')
       FROM student_roster r WHERE t.${owner}=r.id AND t.${advisor}=r.advisor_id
       AND r.advisor_id LIKE 'demo-cfgs-%' AND r.id LIKE 'AIUCFGS0___' AND t.${field} LIKE '%'||r.name||'Demo %'`);
     const result=await db.query(`UPDATE ${table} t SET ${field}=regexp_replace(t.${field},
       '(CFGS Demo Student |Demo Student |Demo )'||right(r.id,3)||'([ ·–:-]|$)',r.name||'\\2','g')
       FROM student_roster r WHERE t.${owner}=r.id AND t.${advisor}=r.advisor_id
       AND r.advisor_id LIKE 'demo-cfgs-%' AND r.id LIKE 'AIUCFGS0___'
       AND t.${field} ~ ('(CFGS Demo Student |Demo Student |Demo )'||right(r.id,3)||'([ ·–:-]|$)')`);
     console.log(table,field,result.rowCount);
   }
 }
 // The original practice follow-ups used a generic prefix without a number.
 await db.query(`UPDATE advisor_meetings m SET follow_up=r.name||substring(m.follow_up from 5)
 FROM student_roster r WHERE m.student_id=r.id AND m.advisor_id=r.advisor_id
 AND r.advisor_id LIKE 'demo-cfgs-%' AND r.id LIKE 'AIUCFGS0___' AND m.follow_up LIKE 'Demo · %'`);
 await db.query(`UPDATE portal_events e SET body=replace(e.body,'Demo · ',r.name||' · ')
 FROM student_roster r WHERE e.student=r.id AND e.advisor=r.advisor_id
 AND r.advisor_id LIKE 'demo-cfgs-%' AND r.id LIKE 'AIUCFGS0___' AND e.body LIKE '%Follow-up%Demo · %'`);
 const report=await db.query(`SELECT count(distinct r.id) students, count(distinct r.name) names, count(distinct advisor_id) advisors,
 count(*) filter(where case when period='current' then data->>'fullName' else data->>'studentName' end is distinct from r.name) mismatches
 FROM student_roster r JOIN clerk_student_records c ON c.verified_student_id=r.id
 WHERE r.id LIKE 'AIUCFGS0___' AND c.clerk_user_id='demo-cfgs-student-'||right(r.id,3)`);
 console.log(report.rows[0]);
 if(Number(report.rows[0].mismatches))throw Error("Unexpected identity in result sheet");
 await db.query("COMMIT");
 console.log("Verified 80 fictional student identities");
} catch(error){await db.query("ROLLBACK");throw error}finally{await db.end()}
