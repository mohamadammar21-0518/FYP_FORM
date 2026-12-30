import {aiAvailable} from "./aiProvider";
import {synchronizeWeekly} from "./weeklyNotifications";
import {weeklyEstimates} from "../shared/weeklyModel";
import {academic} from "./demoAcademic";
import {demoScorer} from "./publicPrediction";
import { attendancePlanInput, calculatePlan, reconcilePlan } from "../shared/attendancePlan";
import { attendancePlans } from "../drizzle/schema";
import { simulationView } from "../shared/attendanceSimulation";
import { attendanceSimulations } from "../drizzle/schema";
import { createHash } from "node:crypto";
import { publicPrediction } from "./publicPrediction";
import { and, desc, eq, sql, inArray } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { clerkStudentRecords, meetings, progressSnapshots, roster, supportRequests } from "../drizzle/schema";
import { progressInput, supportInsights, weeklyHistory } from "../shared/progress";
import { currentSemesterSchema, previousResultSchema, type PreviousResult } from "../shared/studentPortal";
import { requireClerkAdmin, verifiedStudentSession, requireClerkAdvisor } from "./clerkPortal";
import { getDb } from "./db";
import { publicProcedure, router } from "./_core/trpc";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const student = publicProcedure.use(async ({ ctx, next }) => next({ ctx: await verifiedStudentSession(ctx.req) }));
const advisor = publicProcedure.use(async ({ ctx, next }) => next({ ctx: { advisorId: await requireClerkAdvisor(ctx.req) } }));
async function advisorAccount(advisorId: string, studentId: string) {
  const accounts = await getDb().select({ account: clerkStudentRecords.clerkUserId })
    .from(roster).innerJoin(clerkStudentRecords, and(eq(clerkStudentRecords.verifiedStudentId, roster.id), eq(clerkStudentRecords.period, "current")))
    .where(and(eq(roster.id, studentId), eq(roster.advisorId, advisorId)));
  if (accounts.length > 1) throw new TRPCError({ code: "CONFLICT", message: "Multiple accounts are linked to this student. Ask the administrator to reconcile the links." });
  const [record] = accounts;
  if (!record) throw new TRPCError({ code: "NOT_FOUND", message: "No linked student record is available in your assigned roster." });
  return record.account;
}
async function workspace(account: string, includePrediction = false) {
  const db = getDb();
  const records = await db.select().from(clerkStudentRecords).where(eq(clerkStudentRecords.clerkUserId, account));
  const current = currentSemesterSchema.safeParse(records.find(r => r.period === "current")?.data);
  const results: Record<string, PreviousResult> = {};
  for (const row of records) if (row.period !== "current") {
    const parsed = previousResultSchema.safeParse(row.data);
    if (parsed.success) results[row.period] = parsed.data;
  }
  const snapshots = await db.select().from(progressSnapshots).where(eq(progressSnapshots.clerkUserId, account))
    .orderBy(desc(progressSnapshots.createdAt), desc(progressSnapshots.id)).limit(100);
  // Select before limiting history: backfilled entries must not hide a newer
  // reporting date or the current semester's latest update.
  const [latestSnapshot] = current.success ? await db.select().from(progressSnapshots)
    .where(and(eq(progressSnapshots.clerkUserId, account), eq(progressSnapshots.semester, current.data.semester), eq(progressSnapshots.intakeYear, current.data.intakeYear)))
    .orderBy(desc(sql`${progressSnapshots.data}->>'date'`), desc(progressSnapshots.id)).limit(1) : [];
  const weekly=current.success?weeklyHistory(await db.select({id:progressSnapshots.id,data:progressSnapshots.data}).from(progressSnapshots).where(and(eq(progressSnapshots.clerkUserId,account),eq(progressSnapshots.semester,current.data.semester),eq(progressSnapshots.intakeYear,current.data.intakeYear),sql`${progressSnapshots.data}->>'week' is not null`))):[];
  const requests = await db.select().from(supportRequests).where(eq(supportRequests.clerkUserId, account))
    .orderBy(desc(supportRequests.createdAt)).limit(100);
  const revision = createHash("sha256").update(JSON.stringify([current.data, Object.entries(results).sort()])).digest("hex");
  return { aiAvailable:aiAvailable(),revision, weekly, runs:weeklyEstimates(weekly,results,current.data?.semester), results, current: current.data ?? null, snapshots, latestSnapshot: latestSnapshot ?? null, requests, insights: supportInsights(results, latestSnapshot?.data),
    prediction: includePrediction ? await publicPrediction(current.data?.semester, results, current.data?.studentId) : null };
}
async function plansFor(account:string) {
 const [profile]=await getDb().select().from(clerkStudentRecords).where(and(eq(clerkStudentRecords.clerkUserId,account),eq(clerkStudentRecords.period,"current")));
 const current=currentSemesterSchema.safeParse(profile?.data);
 if(!current.success)return [];
 const rows=await getDb().select().from(attendancePlans).where(and(eq(attendancePlans.clerkUserId,account),eq(attendancePlans.semester,current.data.semester),eq(attendancePlans.intakeYear,current.data.intakeYear))).orderBy(desc(sql`${attendancePlans.data}->>'date'`),desc(attendancePlans.id));
 const history=(await workspace(account)).weekly;
 const seen=new Set<string>();
 return rows.filter(r=>{if(seen.has(r.data.courseCode)||!current.data.courseAttendance.some(c=>c.courseCode===r.data.courseCode))return false;seen.add(r.data.courseCode);return true;}).map(r=>{const effective=reconcilePlan(r.data,history);return {...r,baseline:r.data,...effective,calculation:calculatePlan(effective.data)};});
}

async function riskRows(advisorId?: string){
 const db=getDb();
 const people=await db.select({id:roster.id,name:roster.name,account:clerkStudentRecords.clerkUserId,data:clerkStudentRecords.data})
 .from(roster).leftJoin(clerkStudentRecords,and(eq(roster.id,clerkStudentRecords.verifiedStudentId),eq(clerkStudentRecords.period,"current")))
 .where(advisorId===undefined?undefined:eq(roster.advisorId,advisorId));
 const unique=new Map(people.map(p=>[p.id,p]));
 const sheets=await db.select({account:clerkStudentRecords.clerkUserId,period:clerkStudentRecords.period,data:clerkStudentRecords.data})
 .from(clerkStudentRecords).where(and(sql`${clerkStudentRecords.period} like '% Semester 1'`,inArray(clerkStudentRecords.clerkUserId,people.flatMap(p=>p.account?[p.account]:[]))));
 return Promise.all(Array.from(unique.values(),async p=>{
 const profile=currentSemesterSchema.safeParse(p.data);
 const base={id:p.id,name:p.name,semester:profile.data?.semester??'—',score:null as number|null,model:'—',review:false,explanation:'',evidence:[] as string[]};
 if(!profile.success||!p.account)return {...base,reason:'No linked profile'};
 if(people.filter(x=>x.id===p.id).length!==1||profile.data.studentId.toUpperCase()!==p.id.toUpperCase())return {...base,reason:'Check account link'};
 const results:Record<string,PreviousResult>={};
 for(const row of sheets.filter(r=>r.account===p.account)){
 const parsed=previousResultSchema.safeParse(row.data);
 if(!parsed.success)return {...base,reason:'Check result sheet'};
 results[row.period]=parsed.data;
 }
 const result=await publicPrediction(profile.data.semester,results,p.id);
 return {...base,score:result.probability,model:result.source==='uci'?'UCI completion':'—',review:result.review,explanation:result.message,evidence:result.evidence,reason:result.probability===null?result.message:result.review?'Above research threshold':'Below research threshold'};
 }));
}
async function saveReport(account:string,input:import('../shared/progress').ProgressInput,demo=false){
 await getDb().transaction(async tx=>{
   await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${account}))`);
   const [row]=await tx.select().from(clerkStudentRecords).where(and(eq(clerkStudentRecords.clerkUserId,account),eq(clerkStudentRecords.period,"current"))).for("update");
   const current=currentSemesterSchema.safeParse(row?.data);
   if(!current.success)throw new TRPCError({code:"BAD_REQUEST",message:"Save your current semester first."});
   const {semester,intakeYear}=current.data;
   const expected=new Set(current.data.courseAttendance.map(c=>c.courseCode));
   if(input.courses.length!==expected.size||input.courses.some(c=>!expected.has(c.code)))throw new TRPCError({code:"BAD_REQUEST",message:"Your courses changed. Reload before saving."});
   const plans=await tx.select().from(attendancePlans).where(and(eq(attendancePlans.clerkUserId,account),eq(attendancePlans.semester,semester),eq(attendancePlans.intakeYear,intakeYear))).orderBy(desc(sql`${attendancePlans.data}->>'date'`),desc(attendancePlans.id));
   for(const course of input.courses.filter(c=>c.held!==undefined)){
     const plan=plans.find(p=>p.data.courseCode===course.code)?.data;
     if(!plan||plan.unit!=="classes"||(plan.throughWeek===undefined&&plan.held!==0))throw new TRPCError({code:"BAD_REQUEST",message:"Save a class-count plan with a baseline week for "+course.code+" in Timetable first."});
     if(plan.teachingWeeks!==undefined&&input.week!>plan.teachingWeeks)throw new TRPCError({code:"BAD_REQUEST",message:"Teaching week exceeds the semester length."});
   }
   await tx.insert(progressSnapshots).values({clerkUserId:account,semester,intakeYear,data:{...input,...(demo?{scenario:"cfgs-recovery"}:{})}});
   const history=weeklyHistory(await tx.select({id:progressSnapshots.id,data:progressSnapshots.data}).from(progressSnapshots).where(and(eq(progressSnapshots.clerkUserId,account),eq(progressSnapshots.semester,semester),eq(progressSnapshots.intakeYear,intakeYear))));
   const seen=new Set<string>();
   try{for(const p of plans){if(seen.has(p.data.courseCode))continue;seen.add(p.data.courseCode);reconcilePlan(p.data,history)}}catch(e){throw new TRPCError({code:"BAD_REQUEST",message:e instanceof Error?e.message:"Check the class counts."})}
   if(input.week)await synchronizeWeekly(tx,account,semester,intakeYear,demo);
 });
}
async function saveCoursePlan(account:string,input:import('../shared/attendancePlan').AttendancePlan,demo=false){
 await getDb().transaction(async tx=>{
   await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${account}))`);
   const [row]=await tx.select().from(clerkStudentRecords).where(and(eq(clerkStudentRecords.clerkUserId,account),eq(clerkStudentRecords.period,"current"))).for("update");
   const current=currentSemesterSchema.safeParse(row?.data);
   if(!current.success||!current.data.courseAttendance.some(c=>c.courseCode===input.courseCode))throw new TRPCError({code:"BAD_REQUEST",message:"Select a course in your current semester."});
   const {semester,intakeYear}=current.data;
   const history=weeklyHistory(await tx.select({id:progressSnapshots.id,data:progressSnapshots.data}).from(progressSnapshots).where(and(eq(progressSnapshots.clerkUserId,account),eq(progressSnapshots.semester,semester),eq(progressSnapshots.intakeYear,intakeYear))));
   try{reconcilePlan(input,history)}catch(e){throw new TRPCError({code:"BAD_REQUEST",message:e instanceof Error?e.message:"Check the schedule."})}
   await tx.insert(attendancePlans).values({clerkUserId:account,semester,intakeYear,data:input});
   await synchronizeWeekly(tx,account,semester,intakeYear,demo);
 });
}
const confirmed=z.object({confirmedComplete:z.literal(true)});
async function demoRows(advisor?:string){
 const db=getDb();
 if(!(await db.execute(sql`select to_regclass('aiu_demo_v2') as present`)).rows[0].present)return [];
 const rows=await db.execute(sql`select id,advisor,payload from aiu_demo_v2 ${advisor?sql`where advisor=${advisor}`:sql.raw("")} order by id`);
 const score=await demoScorer();
 return rows.rows.map(row=>{
 const s=academic(row.payload);
 return {id:"Demo "+String(row.id).slice(-4),...score(s.semester_1),first:s.semester_1,second:s.semester_2,group:String(row.advisor).slice(-6),programme:s.programme,year:s.intake_year,g1:s.semester_1.gpa,g2:s.semester_2.gpa,a1:s.semester_1.attendance,a2:s.semester_2.attendance};
 });
}
import {cfgsStudent} from "../shared/cfgs";
const replay = student.input(z.object({number:z.number().int().min(1).max(80)})).use(async ({ctx,input,next}) => {
  const demo = cfgsStudent(input.number);
  if (process.env.NODE_ENV !== "development" || !process.env.LOCAL_GMAIL_TEST_USER_ID ||
      ctx.clerkUserId !== process.env.LOCAL_GMAIL_TEST_USER_ID ||
      await advisorAccount(demo.advisor.id, demo.id) !== demo.account)
    throw new TRPCError({code:"FORBIDDEN"});
  return next({ctx:{replayAccount:demo.account}});
});
async function replayView(account:string) {
  const view=await workspace(account,true);
  const active=view.snapshots.some(row=>"scenario" in row.data && row.data.scenario==="cfgs-recovery");
  if (!view.current) throw new TRPCError({code:"NOT_FOUND",message:"Missing CFGS student profile."});
  const latest = view.weekly[0]?.courses;
  const current = {...view.current,courseAttendance:view.current.courseAttendance.map(course=>{
    const report = latest?.find(row=>row.code===course.courseCode);
    return {...course,attendancePercentage:report?.attendance ?? course.attendancePercentage};
  })};
  const sharedActions = await getDb().select({
    id: meetings.id, date: meetings.date, action: meetings.followUp,
    dueDate: meetings.dueDate, completedAt: meetings.completedAt,
  }).from(meetings)
    .innerJoin(roster, and(eq(roster.id, meetings.studentId), eq(roster.advisorId, meetings.advisorId)))
    .where(and(eq(meetings.studentId,current.studentId),eq(meetings.shared,true)));
  return {sharedActions,runs:view.runs,history:view.weekly,week:active ? view.weekly[0]?.week ?? 0 : 0,score:view.prediction?.probability,
    current,results:view.results,prediction:view.prediction,
    aiAvailable:aiAvailable()};
}
export const progressRouter = router({
 weeklyRoster:advisor.query(async({ctx})=>{
   const db=getDb();
   const links=await db.select({id:roster.id,account:clerkStudentRecords.clerkUserId,data:clerkStudentRecords.data}).from(roster).innerJoin(clerkStudentRecords,and(eq(roster.id,clerkStudentRecords.verifiedStudentId),eq(clerkStudentRecords.period,"current"))).where(eq(roster.advisorId,ctx.advisorId));
   if(!links.length)return [];
   const accounts=links.map(l=>l.account);
   const [snapshots,sheets,plans]=await Promise.all([db.select().from(progressSnapshots).where(inArray(progressSnapshots.clerkUserId,accounts)),db.select().from(clerkStudentRecords).where(and(inArray(clerkStudentRecords.clerkUserId,accounts),sql`${clerkStudentRecords.period} <> 'current'`)),db.select().from(attendancePlans).where(inArray(attendancePlans.clerkUserId,accounts)).orderBy(desc(sql`${attendancePlans.data}->>'date'`),desc(attendancePlans.id))]);
   return links.filter(l=>links.filter(x=>x.id===l.id).length===1).map(l=>{
     const current=currentSemesterSchema.safeParse(l.data);const results:Record<string,PreviousResult>={};
     for(const row of sheets.filter(s=>s.clerkUserId===l.account)){const p=previousResultSchema.safeParse(row.data);if(p.success)results[row.period]=p.data}
     const history=current.success?weeklyHistory(snapshots.filter(s=>s.clerkUserId===l.account&&s.semester===current.data.semester&&s.intakeYear===current.data.intakeYear)):[];
     const last=weeklyEstimates(history,results,current.data?.semester).at(-1);
     const attendance:Record<string,number|null>={};
     if(current.success)for(const course of current.data.courseAttendance){const plan=plans.find(p=>p.clerkUserId===l.account&&p.semester===current.data.semester&&p.intakeYear===current.data.intakeYear&&p.data.courseCode===course.courseCode);attendance[course.courseCode]=plan?calculatePlan(reconcilePlan(plan.data,history).data).current:course.attendancePercentage;}
     return {attendance,id:l.id,week:last?.week??null,score:last?.score??null,review:last?.active??false,stale:!!last&&history.some(w=>w.week>last.week)};
   });
 }),
 replayPlans:replay.query(({ctx})=>plansFor(ctx.replayAccount)),
 saveReplayPlan:replay.input(attendancePlanInput).mutation(({ctx,input})=>saveCoursePlan(ctx.replayAccount,input,true)),
 saveReplayReport:replay.input(progressInput).mutation(({ctx,input})=>saveReport(ctx.replayAccount,input,true)),
 cfgsReplay: replay.query(({ctx}) => replayView(ctx.replayAccount)),
 setReplayWeek: replay.input(z.object({week:z.number().int().min(0).max(4)})).mutation(async ({ctx,input}) => {
   const {replayAccount}=ctx;
   const rates = [70,74,99,100];
   await getDb().transaction(async tx => {
     await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${replayAccount}))`);
     await tx.delete(progressSnapshots).where(and(eq(progressSnapshots.clerkUserId,replayAccount),
       sql`${progressSnapshots.data}->>'scenario' = 'cfgs-recovery'`));
     for (let i=0; i<input.week; i++) {
       const data = {
         scenario:"cfgs-recovery", week:i+1, date:["2026-01-12","2026-01-19","2026-01-26","2026-02-02"][i],
         courses:[{code:"CFG200",credits:3,repeat:false,attendance:rates[i]}],
       };
       await tx.insert(progressSnapshots).values({clerkUserId:replayAccount,semester:"Semester 2",intakeYear:"2025/2026 October",data});
     }
     await synchronizeWeekly(tx,replayAccount,"Semester 2","2025/2026 October",true,input.week===0);
   });
   return replayView(replayAccount);
 }),
 demoAdmin:publicProcedure.query(async({ctx})=>{await requireClerkAdmin(ctx.req);return demoRows()}),
 demoAdvisor:advisor.query(({ctx})=>demoRows(ctx.advisorId)),
 demoPreview:publicProcedure.query(()=>{if(process.env.NODE_ENV!=="development"||process.env.DEMO_PREVIEW!=="true")throw new TRPCError({code:"NOT_FOUND"});return demoRows()}),

 advisorRisk:advisor.input(confirmed).mutation(({ctx})=>riskRows(ctx.advisorId)),
 adminRisk:publicProcedure.input(confirmed).mutation(async({ctx})=>{await requireClerkAdmin(ctx.req);return riskRows();}),

 planMine:student.query(({ctx})=>plansFor(ctx.clerkUserId)),
 planAssigned:advisor.input(z.string().min(1).max(11)).query(async ({ctx,input})=>plansFor(await advisorAccount(ctx.advisorId,input))),
 savePlan:student.input(attendancePlanInput).mutation(({ctx,input})=>saveCoursePlan(ctx.clerkUserId,input)),
 planAlerts:advisor.query(async ({ctx})=>{
  const links=await getDb().select({studentId:roster.id,name:roster.name,account:clerkStudentRecords.clerkUserId}).from(roster).innerJoin(clerkStudentRecords,and(eq(clerkStudentRecords.verifiedStudentId,roster.id),eq(clerkStudentRecords.period,"current"))).where(eq(roster.advisorId,ctx.advisorId));
  const rows=await Promise.all(links.map(async l=>(await plansFor(l.account)).filter(p=>p.calculation.status!=="on_track").map(p=>({studentId:l.studentId,name:l.name,courseCode:p.data.courseCode,date:p.data.date,...p.calculation}))));return rows.flat();
 }),
  simulationMine: student.query(async ({ctx}) => {
    const [row]=await getDb().select().from(attendanceSimulations).where(eq(attendanceSimulations.clerkUserId,ctx.clerkUserId));
    return simulationView(row?.week??0);
  }),
  advanceSimulation: student.input(z.object({expectedWeek:z.number().int().min(0).max(11)})).mutation(async ({ctx,input})=>getDb().transaction(async tx=>{
    await tx.insert(attendanceSimulations).values({clerkUserId:ctx.clerkUserId}).onConflictDoNothing();
    const [row]=await tx.select().from(attendanceSimulations).where(eq(attendanceSimulations.clerkUserId,ctx.clerkUserId)).for("update");
    if(row.week!==input.expectedWeek) return simulationView(row.week);
    const week=row.week+1;
    await tx.update(attendanceSimulations).set({week,updatedAt:new Date()}).where(eq(attendanceSimulations.clerkUserId,ctx.clerkUserId));
    return simulationView(week);
  })),
  simulationAssigned: advisor.input(z.string().min(1).max(11)).query(async ({ctx,input})=>{
    const account=await advisorAccount(ctx.advisorId,input);
    const [row]=await getDb().select().from(attendanceSimulations).where(eq(attendanceSimulations.clerkUserId,account));
    return simulationView(row?.week??0);
  }),
  weeklyAlerts: advisor.query(async ({ctx})=>{
 const rows=await getDb().select({studentId:roster.id,name:roster.name,id:progressSnapshots.id,data:progressSnapshots.data})
 .from(roster).innerJoin(clerkStudentRecords,and(eq(clerkStudentRecords.verifiedStudentId,roster.id),eq(clerkStudentRecords.period,"current")))
 .innerJoin(progressSnapshots,and(eq(progressSnapshots.clerkUserId,clerkStudentRecords.clerkUserId),
 sql`${progressSnapshots.semester} = ${clerkStudentRecords.data}->>'semester'`,
 sql`${progressSnapshots.intakeYear} = ${clerkStudentRecords.data}->>'intakeYear'`))
 .where(and(eq(roster.advisorId,ctx.advisorId),sql`${progressSnapshots.data}->>'week' is not null`));
 const groups=new Map<string,typeof rows>();
 for(const row of rows){if(!groups.has(row.studentId))groups.set(row.studentId,[]);groups.get(row.studentId)!.push(row)}
 return Array.from(groups.values()).flatMap(group=>{
 const latest=weeklyHistory(group)[0];
 return latest?.courses.filter(c=>c.streak>=2||c.forecastStreak>=2).map(c=>({studentId:group[0].studentId,name:group[0].name,code:c.code,week:latest.week,streak:c.streak,forecastStreak:c.forecastStreak}))??[];
 });
 }),
  simulationAlerts: advisor.query(async ({ctx})=>{
    const rows=await getDb().select({studentId:roster.id,name:roster.name,week:attendanceSimulations.week})
      .from(attendanceSimulations).innerJoin(clerkStudentRecords,and(eq(clerkStudentRecords.clerkUserId,attendanceSimulations.clerkUserId),eq(clerkStudentRecords.period,"current")))
      .innerJoin(roster,eq(roster.id,clerkStudentRecords.verifiedStudentId)).where(eq(roster.advisorId,ctx.advisorId));
    return rows.flatMap(r=>simulationView(r.week).courses.filter(c=>c.streak>=2||c.forecastStreak>=2).map(c=>({forecastStreak:c.forecastStreak,studentId:r.studentId,name:r.name,code:c.code,streak:c.streak,week:r.week})));
  }),
  predictMine: student.input(z.object({ confirmedComplete: z.literal(true) })).mutation(async ({ ctx }) => (await workspace(ctx.clerkUserId, true)).prediction),
  predictAssigned: advisor.input(z.object({ studentId: z.string().min(1).max(11), confirmedComplete: z.literal(true) })).mutation(async ({ ctx, input }) => (await workspace(await advisorAccount(ctx.advisorId, input.studentId), true)).prediction),
  researchReport: advisor.query(async () => {
    try {
      const report = JSON.parse(await readFile(resolve(process.cwd(), "ml/output/report.json"), "utf8"));
      if (report.status !== "research_only_not_for_live_advising" || report.source?.length !== 1 || report.source[0] !== "synthetic") return null;
      const metric = z.object({ precision: z.number().min(0).max(1), recall: z.number().min(0).max(1), alerts: z.number().nonnegative(), pr_auc_average_precision: z.number().min(0).max(1).optional(), brier_score: z.number().min(0).max(1).optional() });
      return { selected: String(report.selected_by_validation), rows: Object.entries(report.results).map(([name, value]) => ({ name, ...metric.parse((value as { test?: unknown }).test ?? value) })) };
    } catch { return null; }
  }),
  advisorQueue: advisor.query(async ({ ctx }) => getDb().select({ id: supportRequests.id, studentId: roster.id, name: roster.name, message: supportRequests.message, status: supportRequests.status, createdAt: supportRequests.createdAt })
    .from(supportRequests)
    .innerJoin(clerkStudentRecords, and(eq(clerkStudentRecords.clerkUserId, supportRequests.clerkUserId), eq(clerkStudentRecords.period, "current")))
    .innerJoin(roster, eq(roster.id, clerkStudentRecords.verifiedStudentId))
    .where(and(eq(roster.advisorId, ctx.advisorId),sql`${supportRequests.status} <> 'resolved'`)).orderBy(desc(supportRequests.createdAt))),
  mine: student.query(({ ctx }) => workspace(ctx.clerkUserId)),
  save: student.input(progressInput).mutation(({ctx,input})=>saveReport(ctx.clerkUserId,input)),
  request: student.input(z.object({ message: z.string().trim().min(5).max(2000) })).mutation(async ({ ctx, input }) => {
    if (!ctx.linkedStudentId) throw new TRPCError({ code: "BAD_REQUEST", message: "An advisor assignment must be linked before sending a request." });
    const [assignment] = await getDb().select({ id: roster.id }).from(roster).where(eq(roster.id, ctx.linkedStudentId));
    if (!assignment) throw new TRPCError({ code: "BAD_REQUEST", message: "Your advisor assignment is unavailable." });
    await getDb().insert(supportRequests).values({ clerkUserId: ctx.clerkUserId, message: input.message });
  }),
  completeAction: student.input(z.object({ id: z.number().int().positive(), done: z.boolean() })).mutation(async ({ ctx, input }) => {
    if (!ctx.linkedStudentId) throw new TRPCError({ code: "NOT_FOUND" });
    await getDb().transaction(async tx => {
      const [assignment] = await tx.select().from(roster).where(eq(roster.id, ctx.linkedStudentId!)).for("update");
      if (!assignment) throw new TRPCError({ code: "NOT_FOUND" });
      const changed = await tx.update(meetings).set({ completedAt: input.done ? new Date() : null })
        .where(and(eq(meetings.id, input.id), eq(meetings.studentId, assignment.id), eq(meetings.advisorId, assignment.advisorId), eq(meetings.shared, true)))
        .returning({ id: meetings.id });
      if (!changed.length) throw new TRPCError({ code: "NOT_FOUND", message: "This shared action is unavailable." });
    });
  }),
  advisorView: advisor.input(z.string().min(1).max(11)).query(async ({ ctx, input }) => workspace(await advisorAccount(ctx.advisorId, input))),
  respond: advisor.input(z.object({ studentId: z.string().min(1).max(11), id: z.number().int().positive(), status: z.enum(["reviewed", "action_agreed", "resolved"]), response: z.string().trim().min(1).max(2000) }))
    .mutation(async ({ ctx, input }) => {
      await getDb().transaction(async tx => {
        const [assignment] = await tx.select().from(roster).where(and(eq(roster.id, input.studentId), eq(roster.advisorId, ctx.advisorId))).for("update");
        if (!assignment) throw new TRPCError({ code: "NOT_FOUND" });
        const account = await advisorAccount(ctx.advisorId, input.studentId);
        const rows = await tx.update(supportRequests).set({ status: input.status, response: input.response, updatedAt: new Date() })
          .where(and(eq(supportRequests.id, input.id), eq(supportRequests.clerkUserId, account))).returning({ id: supportRequests.id });
        if (!rows.length) throw new TRPCError({ code: "NOT_FOUND" });
      });
    }),
});

