import {createClerkClient,verifyToken} from "@clerk/backend";
vi.mock("@clerk/backend",()=>({createClerkClient:vi.fn(),verifyToken:vi.fn()}));
import 'dotenv/config';
import { it,expect,vi } from 'vitest';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { advisors,clerkStudentRecords,progressSnapshots } from '../drizzle/schema';
import { eq } from 'drizzle-orm';
import { studentPortalRouter } from './studentPortal';
import { progressRouter } from './progress';
import { advisingRouter } from './advising';
import { appRouter } from './routers';
import { verifiedStudentSession,requireClerkAdvisor,requireClerkAdmin } from './clerkPortal';
let activeDb: any;
it.skipIf(process.env.RUN_CFGS_FLOW !== "true")("scores the 20 assigned CFGS demo students", async () => {
  const pool = new Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.DATABASE_SSL==='disable'?false:{rejectUnauthorized:true}});
  try {
    activeDb = drizzle(pool);
    vi.mocked(requireClerkAdvisor).mockResolvedValue("demo-cfgs-mohd-fadli");
    const ctx = {req:{} as never,res:{} as never};
    const dashboard = await advisingRouter.createCaller(ctx).dashboard();
    const rows = await progressRouter.createCaller(ctx).advisorRisk({confirmedComplete:true});
    const seeded = rows.filter(row=>/^AIUCFGS\d{4}$/.test(row.id));
    expect(seeded.map(row=>row.id).sort()).toEqual(Array.from({length:20},(_,i)=>"AIUCFGS"+String(i+1).padStart(4,"0")));
    expect(rows.map(row=>row.id).sort()).toEqual(dashboard.students.map(row=>row.id).sort());
    for (const row of seeded) {
      expect(row.score, row.reason).toBeGreaterThanOrEqual(0);
      expect(row.score).toBeLessThanOrEqual(1);
    }
    const all = [...seeded];
    for (const slug of ["farah-nadiah","muhd-norizam","wan-nor-iffah"]) {
      vi.mocked(requireClerkAdvisor).mockResolvedValue("demo-cfgs-"+slug);
      const group = (await progressRouter.createCaller(ctx).advisorRisk({confirmedComplete:true})).filter(row=>/^AIUCFGS\d{4}$/.test(row.id));
      expect(group).toHaveLength(20);
      all.push(...group);
    }
    expect(new Set(all.map(row=>row.id)).size).toBe(80);
    const scores = all.map(row=>row.score ?? -1);
    expect(Math.min(...scores)).toBeGreaterThanOrEqual(0);
    expect(all.some(row=>row.review)).toBe(true);
    expect(all.some(row=>!row.review)).toBe(true);
    console.log("Range", Math.min(...scores), Math.max(...scores), "distinct",new Set(scores).size,"review",all.filter(row=>row.review).length);
    vi.stubEnv("NODE_ENV","development");
    vi.stubEnv("LOCAL_GMAIL_TEST_USER_ID","test-replay");
    vi.mocked(verifiedStudentSession).mockResolvedValue({clerkUserId:"test-replay",linkedStudentId:undefined});
    vi.mocked(requireClerkAdvisor).mockResolvedValue("demo-cfgs-mohd-fadli");
    const rollback = new Error("replay rollback");
    await expect(drizzle(pool).transaction(async tx=>{
      activeDb=tx;
      const progress = progressRouter.createCaller(ctx);
      for (const [index,slug] of ["mohd-fadli","farah-nadiah","muhd-norizam","wan-nor-iffah"].entries()) {
        vi.mocked(requireClerkAdvisor).mockResolvedValue("demo-cfgs-"+slug);
        const number=index*20+20;
        const id="AIUCFGS00"+number;
        const original=await progress.setReplayWeek({number,week:0});
        const service=appRouter.createCaller(ctx).consultations;
        const student={role:"student" as const,demo:number};
        const staff={role:"advisor" as const,student:id};
        await expect(service.act({identity:staff,key:crypto.randomUUID(),action:"demoSlots",body:""})).rejects.toThrow();
        await service.act({identity:student,key:crypto.randomUUID(),action:"demoSlots",body:""});
        expect((await service.feed({identity:student})).calendar.some(s=>s.status==="available")).toBe(true);
        const starts=new Date(Date.UTC(2039,5,12,7)).toISOString();
        await service.act({identity:staff,key:crypto.randomUUID(),action:"publish",starts,body:""});
        const slot=(await service.feed({identity:student})).calendar.find(s=>s.starts.toISOString()===starts)!;
        const request={identity:student,key:crypto.randomUUID(),action:"request" as const,id:slot.id,version:1,body:"Test meeting"};
        await service.act(request);
        await service.act(request);
        await expect(service.act({...request,key:crypto.randomUUID(),identity:{role:"student",demo:number-1}})).rejects.toThrow();
        expect((await service.feed({identity:staff})).calendar.find(s=>s.id===slot.id)?.status).toBe("requested");
        await service.act({identity:staff,action:"confirm",id:slot.id,version:2,key:crypto.randomUUID(),body:""});
        expect((await service.feed({identity:student})).calendar.find(s=>s.id===slot.id)?.status).toBe("confirmed");
        await service.act({identity:student,action:"message",body:"Test response",key:crypto.randomUUID()});
        const message=(await service.feed({identity:staff})).messages[0];
        expect(message.body).toBe("Test response");
        await service.act({identity:staff,action:"read",id:message.id,key:crypto.randomUUID(),body:""});
        expect((await service.feed({identity:staff})).messages[0].advisorRead).toBe(true);
        await service.act({identity:staff,action:"message",body:"Advisor reply",key:crypto.randomUUID()});
        const reply=(await service.feed({identity:student})).messages[0];
        expect(reply.body).toBe("Advisor reply");
        await service.act({identity:student,action:"read",id:reply.id,key:crypto.randomUUID(),body:""});
        expect((await service.feed({identity:student})).messages[0].studentRead).toBe(true);
        for (const week of [1,2,3,4,0]) {
          const result = await progress.setReplayWeek({number,week});
          expect(result.week).toBe(week);
          if(week===2||week===4){
            const text=week===2?"Two low attendance":"recovery confirmed";
            for(const identity of [student,staff]){
              const updates=(await service.feed({identity})).messages;
              expect(updates.some(m=>m.kind==="weekly"&&m.body.includes(text))).toBe(true);
            }
          }
          expect((await progress.advisorView(id)).weekly).toEqual(result.history);
          if (week===0) expect(result).toEqual(original);
          else expect((await progress.weeklyAlerts()).some(row=>row.studentId===id)).toBe(week===2);
        }
      }
      throw rollback;
    })).rejects.toBe(rollback);
  } finally {
    vi.unstubAllEnvs();
    await pool.end();
  }
});
vi.mock('./db',()=>({getDb:()=>activeDb}));
vi.mock('./clerkPortal',()=>({demoAdvisorRequests:new WeakSet(),verifiedStudentSession:vi.fn(),requireClerkAdvisor:vi.fn(),requireClerkAdmin:vi.fn()}));
it.skipIf(process.env.RUN_DB_FLOW!=='true')('saves reviewed results, predicts identically for the owner and advisor, refreshes after replacement, and denies another advisor',async()=>{
 const pool=new Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.DATABASE_SSL==='disable'?false:{rejectUnauthorized:true}});
 const db=drizzle(pool);const rollback=new Error('ROLLBACK_TEST');
 const suffix=Date.now().toString();const aid='demo-cfgs-mohd-fadli';const account='flow-account-'+suffix;const sid='AIU99999887';
 try {await db.transaction(async tx=>{activeDb=tx;
  await tx.insert(advisors).values({id:aid,name:'000 Temporary flow advisor',keyHash:suffix.padStart(64,'a')})
    .onConflictDoUpdate({target:advisors.id,set:{name:'000 Temporary flow advisor'}});
  const auth=await vi.importActual<typeof import("./clerkPortal")>("./clerkPortal");
  vi.stubEnv("STUDENT_EMAIL_DOMAIN","student.aiu.edu.my");
  vi.stubEnv("CLERK_PORTAL_ORIGIN","http://localhost:3000");
  vi.stubEnv("CLERK_SECRET_KEY","mock");
  const user={id:account,primaryEmailAddressId:"primary",emailAddresses:[{id:"primary",emailAddress:"temporary.student@student.aiu.edu.my",verification:{status:"verified"}}],privateMetadata:{}};
  const update=vi.fn(async (_id:string,patch:{privateMetadata:{studentId:string}})=>Object.assign(user,patch));
  vi.mocked(createClerkClient).mockReturnValue({users:{getUser:async()=>user,updateUserMetadata:update}} as unknown as ReturnType<typeof createClerkClient>);
  vi.mocked(verifyToken).mockResolvedValue({sub:account,sid:"session",azp:"http://localhost:3000"} as Awaited<ReturnType<typeof verifyToken>>);
  vi.mocked(verifiedStudentSession).mockImplementation(auth.verifiedStudentSession);vi.mocked(requireClerkAdvisor).mockResolvedValue(aid);
  const ctx={req:{get:()=>"Bearer test"} as never,res:{} as never};const student=studentPortalRouter.createCaller(ctx);const progress=progressRouter.createCaller(ctx);
  const firstVisit=await student.workspace();
  expect(firstVisit.assignedAdvisor).toBeNull();
  expect(firstVisit.advisorOptions).toContain("000 Temporary flow advisor");
  expect(firstVisit.linked).toBe(false);
  expect(firstVisit.autoEnroll).toBe(true);
  const registration={fullName:'Temporary flow student',studentId:sid,studentAdvisor:'000 Temporary flow advisor',intakeYear:'2025/2026 October',semester:'Semester 2' as const,school:'School of Computing and Informatics',programme:'Bachelor in Data Science (Honours)',courseAttendance:[{courseCode:'CS201',courseName:'Current course',attendancePercentage:null}],gpa:null,cgpa:null};
  const draft={...registration,preferredName:"Test",academicSession:"2025/2026",step:1,courses:[{code:"CS201",name:"Current course",credits:"3",attended:"",held:"",total:""}],results:{}};
  await student.saveDraft(draft);
  expect((await student.draft())?.step).toBe(1);
  expect((await student.workspace()).current).toBeNull();
  vi.mocked(verifiedStudentSession).mockResolvedValueOnce({clerkUserId:"other",linkedStudentId:undefined,enrollmentEmail:"other@student.aiu.edu.my"});
  expect(await student.draft()).toBeNull();
  user.emailAddresses[0].emailAddress="AIU12345678@student.aiu.edu.my";
  await expect(student.saveCurrent(registration)).rejects.toMatchObject({code:"CONFLICT"});
  user.emailAddresses[0].emailAddress="temporary.student@student.aiu.edu.my";
  update.mockRejectedValueOnce(new Error("Clerk offline"));
  const setup={...registration,setup:{plans:[],results:{}}};
  await expect(student.saveCurrent(setup)).rejects.toMatchObject({code:"SERVICE_UNAVAILABLE"});
  expect(await student.draft()).toBeNull();
  await expect(student.saveCurrent(setup)).rejects.toMatchObject({code:"CONFLICT"});
  vi.mocked(verifiedStudentSession).mockResolvedValueOnce({clerkUserId:"other",linkedStudentId:undefined,enrollmentEmail:"other@student.aiu.edu.my"});
  await expect(student.saveCurrent(registration)).rejects.toMatchObject({code:"CONFLICT"});
  await student.saveCurrent(registration);
  expect(update).toHaveBeenLastCalledWith(account,{privateMetadata:{studentId:sid}});
  expect((await student.workspace()).linked).toBe(true);
  await student.saveCurrent(registration);
  expect(update).toHaveBeenCalledTimes(2);
  expect((await student.workspace()).assignedAdvisor).toBe("000 Temporary flow advisor");
  expect((await progress.predictMine({confirmedComplete:true}))?.probability).toBeNull();
  await progress.savePlan({courseCode:'CS201',date:'2026-12-14',unit:'classes',total:40,held:20,attended:14,confirmed:true,timetableName:'Reviewed timetable.pdf',timetableText:'Confirmed semester schedule'});
  const ownPlan=await progress.planMine();expect(ownPlan[0].calculation.needed).toBe(18);
  expect(await progress.planAssigned(sid)).toEqual(ownPlan);
  expect((await progress.planAlerts()).some(a=>a.studentId===sid)).toBe(true);
  await progress.savePlan({courseCode:'CS201',date:'2026-12-14',unit:'classes',total:40,held:20,attended:18,confirmed:true,timetableName:'',timetableText:''});
  expect((await progress.planMine())).toHaveLength(1);
  expect((await progress.planAlerts()).some(a=>a.studentId===sid)).toBe(false);
  await progress.save({date:'2026-12-15',courses:[{code:'CS201',credits:3,attendance:90,repeat:false}]});
  await tx.insert(progressSnapshots).values(Array.from({length:101},()=>({clerkUserId:account,semester:'Semester 2' as const,intakeYear:'2025/2026 October',data:{date:'2026-12-13',courses:[{code:'CS201',credits:3,attendance:20,repeat:false}]}})));
  const progressView=await progress.mine();
  expect(progressView.snapshots).toHaveLength(100);
  expect(progressView.latestSnapshot?.data.date).toBe('2026-12-15');
  expect(progressView.insights.some(i=>i.kind==='attendance')).toBe(false);
  expect((await progress.advisorView(sid)).latestSnapshot).toEqual(progressView.latestSnapshot);
  for(const week of [1,2]){await progress.save({week,date:'2026-12-13',courses:[{code:'CS201',credits:3,attendance:week===1?50:90,repeat:false}]});
  if(week===1)expect((await progress.weeklyAlerts()).some(a=>a.studentId===sid)).toBe(false);
  }
  expect((await progress.mine()).weekly[0].courses[0].forecastStreak).toBe(2);
  expect((await progress.weeklyAlerts()).find(a=>a.studentId===sid)).toMatchObject({forecastStreak:2,streak:0});
  vi.mocked(requireClerkAdvisor).mockResolvedValueOnce("unassigned");
  expect((await progress.weeklyAlerts()).some(a=>a.studentId===sid)).toBe(false);
  await progress.save({week:1,date:'2026-12-13',courses:[{code:'CS201',credits:3,attendance:90,repeat:false}]});
  expect((await progress.weeklyAlerts()).some(a=>a.studentId===sid)).toBe(false);
  // A later-saved historical report must not displace a newer reporting date.
  await progress.savePlan({courseCode:'CS201',date:'2026-12-13',unit:'classes',total:40,held:20,attended:10,confirmed:true,timetableName:'',timetableText:''});
  expect((await progress.planMine())[0].data.attended).toBe(18);
  expect((await progress.planAlerts()).some(a=>a.studentId===sid)).toBe(false);
  await progress.savePlan({courseCode:'CS201',date:'2026-12-15',unit:'classes',total:40,held:38,attended:20,confirmed:true,timetableName:'',timetableText:''});
  expect((await progress.planMine())[0].calculation).toMatchObject({remaining:2,needed:12,possible:false,status:'advisor_urgent'});
  expect(await progress.planAssigned(sid)).toEqual(await progress.planMine());
  expect((await progress.planAlerts()).find(a=>a.studentId===sid)?.possible).toBe(false);
  await progress.savePlan({courseCode:'CS201',date:'2026-12-15',unit:'classes',total:40,held:38,attended:36,confirmed:true,timetableName:'',timetableText:''});
  expect((await progress.planMine())[0].data.attended).toBe(36);
  expect((await progress.planAlerts()).some(a=>a.studentId===sid)).toBe(false);
  expect((await progress.simulationMine()).week).toBe(0);
  await progress.advanceSimulation({expectedWeek:0});
  await progress.advanceSimulation({expectedWeek:0});
  expect((await progress.simulationMine()).week).toBe(1);
  await progress.advanceSimulation({expectedWeek:1});
  expect((await progress.simulationAlerts()).some(a=>a.studentId===sid&&a.code==='SIM102'&&a.streak===2)).toBe(true);
  await progress.advanceSimulation({expectedWeek:2});
  expect((await progress.simulationAssigned(sid)).courses[1].streak).toBe(3);
  expect((await progress.simulationAlerts()).filter(a=>a.studentId===sid&&a.code==='SIM102')).toHaveLength(1);
  await progress.advanceSimulation({expectedWeek:3});
  expect((await progress.simulationAlerts()).find(a=>a.studentId===sid&&a.code==='SIM102')).toMatchObject({streak:0,forecastStreak:4});
  expect((await student.workspace()).current?.courseAttendance[0].attendancePercentage).toBeNull();
  const result={studentId:sid,cgpa:'3.0',courses:Array.from({length:6},(_,i)=>({code:'CS10'+i,name:'Earlier course '+i,grade:i<3?'A':'F'}))};
  const input={year:'2025/2026',semester:'Semester 1' as const,result,confirmedPeriod:'2025/2026 Semester 1'};
  await student.savePrevious(input);
  const savedProfile=(await student.workspace()).current!;
  await expect(student.saveCurrent({...savedProfile,semester:'Semester 1'})).rejects.toMatchObject({code:'CONFLICT'});
  await expect(student.saveCurrent({...savedProfile,studentId:'AIU99999888'})).rejects.toMatchObject({code:'BAD_REQUEST'});
  expect((await student.workspace()).current).toEqual(savedProfile);
  vi.mocked(requireClerkAdmin).mockResolvedValue(undefined);
  const admin=appRouter.createCaller(ctx).admin;
  await expect(admin.updatePortalRecord({kind:'current',clerkUserId:account,data:{...savedProfile,semester:'Semester 1'}})).rejects.toMatchObject({code:'CONFLICT'});
  await expect(admin.deletePortalRecord({clerkUserId:account,period:'current'})).rejects.toMatchObject({code:'CONFLICT'});
  expect((await student.workspace()).current).toEqual(savedProfile);
  const own=await progress.predictMine({confirmedComplete:true});const advisor=await progress.predictAssigned({studentId:sid,confirmedComplete:true});
  expect(own?.status).toBe('external_research');expect(advisor).toEqual(own);
  expect((await progress.advisorRisk({confirmedComplete:true})).find(r=>r.id===sid)?.score).toBe(own?.probability);
  expect((await progress.adminRisk({confirmedComplete:true})).find(r=>r.id===sid)?.score).toBe(own?.probability);
  const before=await progress.mine();
  await student.savePrevious({...input,replace:true,result:{...result,courses:result.courses.map(c=>({...c,grade:'A'}))}});
  const after=await progress.mine();expect(after.revision).not.toBe(before.revision);
  const revised=await progress.predictMine({confirmedComplete:true});expect(revised?.probability).not.toEqual(own?.probability);
  expect(await progress.predictAssigned({studentId:sid,confirmedComplete:true})).toEqual(revised);
  await progress.request({message:'Please help me plan support for repeated courses.'});
  const queue=await progress.advisorQueue();const request=queue.find(r=>r.studentId===sid);expect(request).toBeDefined();
  await progress.respond({studentId:sid,id:request!.id,status:'action_agreed',response:'Please review the agreed study plan.'});
  expect((await progress.mine()).requests[0].response).toBe('Please review the agreed study plan.');
  const advising=advisingRouter.createCaller(ctx);
  await advising.addMeeting({studentId:sid,date:'2026-12-14',notes:'Private advisor notes must remain private.',followUp:'Complete a revision plan',dueDate:'2026-12-20',shared:true});
  const shared=(await student.workspace()).sharedActions;expect(shared).toHaveLength(1);expect(shared[0]).not.toHaveProperty('notes');
  await progress.completeAction({id:shared[0].id,done:true});
  expect((await student.workspace()).sharedActions[0].completedAt).not.toBeNull();
  expect((await advising.dashboard()).meetings.find(m=>m.id===shared[0].id)?.completedAt).not.toBeNull();
  vi.mocked(requireClerkAdvisor).mockResolvedValue('unrelated-advisor');
  expect((await progress.advisorRisk({confirmedComplete:true})).some(r=>r.id===sid)).toBe(false);
  await expect(progress.planAssigned(sid)).rejects.toMatchObject({code:'NOT_FOUND'});
  await expect(progress.simulationAssigned(sid)).rejects.toMatchObject({code:'NOT_FOUND'});
  await expect(progress.predictAssigned({studentId:sid,confirmedComplete:true})).rejects.toMatchObject({code:'NOT_FOUND'});
  vi.unstubAllEnvs();throw rollback;
 });}catch(e){if(e!==rollback)throw e;}finally{await pool.end();}
},30000);

it.skipIf(process.env.RUN_DB_FLOW!=='true').each(['student update','admin update','admin delete'] as const)('serializes %s against a historical-result save',async operation=>{
 const pool=new Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.DATABASE_SSL==='disable'?false:{rejectUnauthorized:true}});
 const db=drizzle(pool);activeDb=db;
 const account='concurrent-flow-'+Date.now();
 vi.mocked(verifiedStudentSession).mockResolvedValue({clerkUserId:account,linkedStudentId:undefined});
 vi.mocked(requireClerkAdmin).mockResolvedValue(undefined);
 const ctx={req:{} as never,res:{} as never};
 const student=studentPortalRouter.createCaller(ctx);const admin=appRouter.createCaller(ctx).admin;
 const profile={fullName:'Temporary concurrency student',studentId:'AIU99999889',studentAdvisor:'Temporary advisor',intakeYear:'2025/2026 October',semester:'Semester 2' as const,school:'School of Computing and Informatics',programme:'Bachelor in Data Science (Honours)',courseAttendance:[{courseCode:'CS201',courseName:'Current course',attendancePercentage:null}],gpa:null,cgpa:null};
 try{
  await student.saveCurrent(profile);
  const outcomes=await Promise.allSettled([
   student.savePrevious({year:'2025/2026',semester:'Semester 1',result:{studentId:profile.studentId,cgpa:'3.0',courses:[{code:'CS101',name:'Earlier course',grade:'A'}]},confirmedPeriod:'2025/2026 Semester 1'}),
   operation==='student update'?student.saveCurrent({...profile,semester:'Semester 1'}):operation==='admin update'?admin.updatePortalRecord({kind:'current',clerkUserId:account,data:{...profile,semester:'Semester 1'}}):admin.deletePortalRecord({clerkUserId:account,period:'current'}),
  ]);
  expect(outcomes.filter(o=>o.status==='fulfilled')).toHaveLength(1);
  const workspace=await student.workspace();
  if(!workspace.current||workspace.current.semester==='Semester 1')expect(Object.keys(workspace.results)).toHaveLength(0);
  else{expect(workspace.current?.semester).toBe('Semester 2');expect(Object.keys(workspace.results)).toHaveLength(1);}
 }finally{await db.delete(clerkStudentRecords).where(eq(clerkStudentRecords.clerkUserId,account));await pool.end();}
},30000);

it.skipIf(process.env.RUN_DEMO_FLOW!=='true')('checks the imported cohort, weighted grades and advisor partition',async()=>{
 const pool=new Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.DATABASE_SSL==='disable'?false:{rejectUnauthorized:true}});
 activeDb=drizzle(pool);
 try{
 const router=progressRouter.createCaller({req:{} as never,res:{} as never});
 vi.mocked(requireClerkAdmin).mockResolvedValue(undefined);
 const all=await router.demoAdmin();
 expect(all).toHaveLength(500);
 expect(new Set(all.map(r=>r.id)).size).toBe(500);
 expect(all.filter(r=>r.review)).toHaveLength(59);
 const grades:Record<string,number>={A:4,'A-':3.7,'B+':3.3,B:3,'B-':2.7,'C+':2.3,C:2,'C-':1.7,'D+':1.3,D:1,'D-':0.7,F:0};
 for(const r of all){
 const courses=[...r.first.courses,...r.second.courses];
 const expected=courses.reduce((v,c)=>v+grades[c.grade]*c.credits,0)/courses.reduce((v,c)=>v+c.credits,0);
 expect(Math.abs(expected-r.second.cgpa)).toBeLessThan(.00501);
 expect(r.second.cgpa).toBeGreaterThanOrEqual(2.8);
 expect(r.second.cgpa).toBeLessThanOrEqual(4);
 expect(r.score).toBeGreaterThan(0);
 expect(r.score).toBeLessThan(1);
 }
 const groups=await pool.query('select distinct advisor from aiu_demo_v2');
 expect(groups.rows).toHaveLength(12);
 for(const {advisor} of groups.rows){
 vi.mocked(requireClerkAdvisor).mockResolvedValue(advisor);
 expect(await router.demoAdvisor()).toEqual(all.filter(r=>r.group===advisor.slice(-6)));
 }
 vi.mocked(requireClerkAdvisor).mockRejectedValue(new Error('Unauthorized'));
 await expect(router.demoAdvisor()).rejects.toThrow();
 }finally{await pool.end()}
},30000);
