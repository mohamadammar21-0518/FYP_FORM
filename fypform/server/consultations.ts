import { and, eq, or, desc, gt, sql, inArray } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { meetings, consultations as slots, portalEvents as events, roster, clerkStudentRecords } from "../drizzle/schema";
import { cfgsStudent } from "../shared/cfgs";
import { getDb } from "./db";
import { requireClerkAdvisor, verifiedStudentSession } from "./clerkPortal";
import { publicProcedure, router } from "./_core/trpc";

const identity = z.discriminatedUnion("role",[
  z.object({role:z.literal("advisor"), student:z.string().max(11).optional()}),
  z.object({role:z.literal("student"), demo:z.number().int().min(1).max(80).optional()})
]);
function reject(message:string):never {throw new TRPCError({code:"CONFLICT",message});}
const member=publicProcedure.input(z.object({identity})).use(async({ctx,input,next})=>{
  const who=input.identity;
  if(who.role==="advisor"){
    const advisor=await requireClerkAdvisor(ctx.req);
    return next({ctx:{advisor,student:who.student,staff:true}});
  }
  const session=await verifiedStudentSession(ctx.req);
  let student=session.linkedStudentId;
  if(who.demo){
    const profile=cfgsStudent(who.demo);
    if(process.env.NODE_ENV!=="development" || session.clerkUserId!==process.env.LOCAL_GMAIL_TEST_USER_ID)
      throw new TRPCError({code:"FORBIDDEN"});
    const [found]=await getDb().select({id:clerkStudentRecords.verifiedStudentId}).from(clerkStudentRecords)
      .where(and(eq(clerkStudentRecords.clerkUserId,profile.account),eq(clerkStudentRecords.period,"current")));
    if(found?.id!==profile.id)throw new TRPCError({code:"FORBIDDEN"});
    student=profile.id;
  }
  if(!student)reject("Link your student profile to an advisor first.");
  const [assignment]=await getDb().select().from(roster).where(eq(roster.id,student));
  if(!assignment?.advisorId)reject("No active advisor assignment.");
  return next({ctx:{advisor:assignment.advisorId,student,staff:false}});
});
const actions=z.enum(["demoSlots","finishTask","reopenTask","publish","request","confirm","decline","cancel","complete","message","read"]);
export const consultationsRouter=router({
  feed:member.query(async({ctx})=>{
    const db=getDb();
    const assigned=db.select({id:roster.id}).from(roster).where(eq(roster.advisorId,ctx.advisor));
    const calendar=await db.select().from(slots).where(and(eq(slots.advisor,ctx.advisor),
      or(and(eq(slots.status,"available"),gt(slots.starts,new Date())),
        ctx.student?and(eq(slots.student,ctx.student),inArray(slots.student,assigned)):inArray(slots.student,assigned))))
      .orderBy(slots.starts);
    const messages=await db.select().from(events).where(and(eq(events.advisor,ctx.advisor),
      inArray(events.student,assigned),ctx.student?eq(events.student,ctx.student):undefined))
      .orderBy(desc(events.id)).limit(100);
    const tasks=ctx.staff?[]:await db.select({id:meetings.id,date:meetings.date,action:meetings.followUp,dueDate:meetings.dueDate,completedAt:meetings.completedAt}).from(meetings)
      .where(and(eq(meetings.advisorId,ctx.advisor),eq(meetings.studentId,ctx.student!),eq(meetings.shared,true),inArray(meetings.studentId,assigned))).orderBy(desc(meetings.date));
    return {calendar,messages,tasks};
  }),
  act:member.input(z.object({
    action:actions, starts:z.iso.datetime().optional(), id:z.number().int().positive().optional(),
    version:z.number().int().positive().optional(), body:z.string().trim().max(1200).default(""),
    key:z.uuid()
  })).mutation(async({ctx,input})=>getDb().transaction(async tx=>{
    const {advisor,staff}=ctx;
    const {action,body}=input;
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"consult:"+advisor}))`);
    const sender=staff?"advisor":"student";
    const eventKey=[advisor,ctx.student,sender,input.key].join(":");
    const [sent]=await tx.select({id:events.id}).from(events).where(eq(events.eventKey,eventKey));
    if(sent)return;
    if(action==="demoSlots"){
      const who=input.identity;
      if(staff||who.role!=="student"||!who.demo||advisor!==cfgsStudent(who.demo).advisor.id)
        throw new TRPCError({code:"FORBIDDEN"});
      const today=new Date(Date.now()+8*3600000);
      const dates:Date[]=[];
      for(let day=1;dates.length<6;day++){
        const date=new Date(Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),today.getUTCDate()+day,2));
        if(date.getUTCDay()%6) dates.push(date,new Date(+date+4*3600000));
      }
      const existing=await tx.select().from(slots).where(and(eq(slots.advisor,advisor),inArray(slots.starts,dates),inArray(slots.status,["available","requested","confirmed"])));
      const free=dates.filter(d=>!existing.some(s=>+s.starts===+d));
      if(!free.length)return;
      await tx.insert(slots).values(free.map(starts=>({advisor,starts})));
      return;
    }
    if(action==="publish"){
      if(!staff||!input.starts)throw new TRPCError({code:"FORBIDDEN"});
      const starts=new Date(input.starts);
      if(starts.getTime()<=Date.now()||starts.getUTCMinutes()%30||starts.getUTCSeconds()||starts.getUTCMilliseconds())
        reject("Choose a future time on the hour or half hour.");
      const [taken]=await tx.select().from(slots).where(and(eq(slots.advisor,advisor),eq(slots.starts,starts),inArray(slots.status,["available","requested","confirmed"])));
      if(taken)reject("This time is already on your calendar.");
      await tx.insert(slots).values({advisor,starts});
      return;
    }
    const [slot]=input.id&&action!=="read"?await tx.select().from(slots)
      .where(and(eq(slots.id,input.id),eq(slots.advisor,advisor))).for("update"):[];
    if(action==="cancel" && staff && slot?.status==="available" && slot.version===input.version){
      await tx.delete(slots).where(eq(slots.id,slot.id));
      return;
    }
    const student=ctx.student || (staff?slot?.student:null);
    if(!student)reject("Open a student record first.");
    const [owner]=await tx.select().from(roster).where(and(eq(roster.id,student),eq(roster.advisorId,advisor))).for("update");
    if(!owner)throw new TRPCError({code:"FORBIDDEN"});
    if(action==="finishTask"||action==="reopenTask"){
      if(staff||!input.id)throw new TRPCError({code:"FORBIDDEN"});
      const changed=await tx.update(meetings).set({completedAt:action==="finishTask"?new Date():null})
        .where(and(eq(meetings.studentId,student),eq(meetings.advisorId,advisor),eq(meetings.shared,true),eq(meetings.id,input.id))).returning({id:meetings.id});
      if(!changed.length)reject("This follow-up is no longer shared.");
      return;
    }
    if(action==="read"){
      if(!input.id)reject("Select a notification.");
      await tx.update(events).set(staff?{advisorRead:true}:{studentRead:true}).where(and(eq(events.id,input.id),eq(events.advisor,advisor),eq(events.student,student)));
      return;
    }
    let text=body;
    if(action==="message"){
      if(!text)reject("Enter a message.");
    }else{
      if(!slot||slot.version!==input.version||(slot.student&&slot.student!==student))reject("The appointment changed. Refresh your calendar.");
      const future=slot.starts.getTime()>Date.now();
      const allowed={
        request:!staff&&slot.status==="available"&&future&&!!body,
        confirm:staff&&slot.status==="requested"&&future,
        decline:staff&&slot.status==="requested",
        complete:staff&&slot.status==="confirmed"&&!future,
        cancel:["confirmed","requested"].includes(slot.status)
      };
      if(!allowed[action])reject("This change is no longer available.");
      const status={request:"requested",confirm:"confirmed",decline:"declined",complete:"completed",cancel:"cancelled"}[action];
      await tx.update(slots).set({student,status,version:slot.version+1,
        topic:action==="request"?body:slot.topic,details:body||slot.details}).where(eq(slots.id,slot.id));
      text="Meeting "+status+" · "+slot.starts.toLocaleString("en-MY",{timeZone:"Asia/Kuala_Lumpur"})+" MYT · "+(body||slot.topic);
    }
    await tx.insert(events).values({student,advisor,eventKey,sender,kind:action,body:text,studentRead:!staff,advisorRead:staff});
  }))
});
