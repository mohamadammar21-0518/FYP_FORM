import { z } from "zod";
import type { PreviousResult } from "./studentPortal";

export const progressInput = z.object({
  week: z.number().int().min(1).max(52).optional(),
  date: z.iso.date().refine(value => value <= new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kuala_Lumpur" }).format(new Date()), "Choose today or an earlier date."),
  courses: z.array(z.object({
    code: z.string().trim().toUpperCase().min(1).max(18),
    credits: z.number().min(0).max(30).nullable(),
    attendance: z.number().min(0).max(100).nullable(),
    held: z.number().int().min(0).max(100000).optional(),
    attended: z.number().int().min(0).max(100000).optional(),
    repeat: z.boolean(),
  })).min(1).max(10),
}).refine(value => new Set(value.courses.map(c => c.code)).size === value.courses.length, "Each course must appear once.")
 .refine(v=>v.courses.every(c=>(c.held===undefined&&c.attended===undefined)||(v.week!==undefined&&c.held!==undefined&&c.attended!==undefined&&c.attended<=c.held)),"Weekly counts require a teaching week and attended ≤ held.")
 .transform(v=>({...v,courses:v.courses.map(c=>c.held===undefined?c:{...c,attendance:c.held?100*c.attended!/c.held:null})}));
export type ProgressInput = z.infer<typeof progressInput>;
export type SupportInsight = { id: string; title: string; evidence: string; action: string; kind: "academic" | "attendance" | "information" };

/** Review guides, not university decisions or ML probabilities. No missing value is treated as zero. */
export function supportInsights(results: Record<string, PreviousResult>, snapshot?: ProgressInput | null): SupportInsight[] {
  const rows = Object.entries(results).sort(([a], [b]) => a.localeCompare(b));
  const insights: SupportInsight[] = [];
  const recent = rows.slice(-2);
  if (recent.length === 2 && recent.every(([, r]) => r.gpa !== undefined && r.gpa !== "")) {
    const change = Number(recent[1][1].gpa) - Number(recent[0][1].gpa);
    if (change <= -0.3) insights.push({ id: "gpa-change", kind: "academic", title: "Discuss your GPA change", evidence: `GPA changed from ${recent[0][1].gpa} to ${recent[1][1].gpa} across the two latest saved periods.`, action: "Review difficult subjects with your advisor and agree a study plan." });
  }
  // Only the latest attempt of each course is considered; a later pass resolves an older failure.
  const courses = new Map<string, { grade: string; name: string }>();
  for (const [, result] of rows) for (const course of result.courses) courses.set(course.code.toUpperCase(), course);
  const failed = [...courses.entries()].filter(([, c]) => /^(F|F\*|FAIL)$/i.test(c.grade));
  if (failed.length) insights.push({ id: "previous-failures", kind: "academic", title: "Review earlier course outcomes", evidence: `Latest recorded unsuccessful attempts: ${failed.map(([code]) => code).join(", ")}.`, action: "Confirm repeat requirements and suitable academic support with your advisor." });
  if (!rows.length) insights.push({ id: "history", kind: "information", title: "Build your academic history", evidence: "No previous result is saved. This is expected for a first-semester student.", action: "Add available previous results; no estimate is made from missing grades." });
  if (!snapshot) insights.push({ id: "snapshot", kind: "information", title: "Add a dated progress update", evidence: "No manual progress update is saved.", action: "Record current credits and any attendance available from Student Hub." });
  for (const course of snapshot?.courses ?? []) {
    if (course.repeat) insights.push({ id: `repeat:${course.code}`, kind: "academic", title: `Plan support for ${course.code}`, evidence: "You marked this as a repeated course.", action: "Agree a manageable revision plan with your advisor." });
    if (course.attendance !== null && course.attendance < 80) insights.push({ id: `attendance:${course.code}`, kind: "attendance", title: `Check attendance for ${course.code}`, evidence: `${course.attendance}% was entered for ${snapshot!.date}. The review guide is 80%; this is not an official attendance decision.`, action: "Check the official record and discuss any barriers to attending." });
  }
  return insights;
}

export function weeklyHistory(rows:{id:number;data:ProgressInput}[]){
 const replay = rows.filter(row=>"scenario" in row.data && row.data.scenario==="cfgs-recovery");
 if(replay.length) rows=replay;
 const reports=new Map<number,typeof rows[number]>();
 for(const row of rows){
 const week=row.data.week;
 if(!week)continue;
 const old=reports.get(week);
 if(!old||row.id>old.id)reports.set(week,row);
 }
 const weeks=[...reports.keys()].sort((a,b)=>b-a);
 return weeks.map(week=>{
 const report=reports.get(week)!.data;
 return {week,date:report.date,courses:report.courses.map(course=>{
 let streak=0;
 for(let i=week;i>0;i--){
 const rate=reports.get(i)?.data.courses.find(c=>c.code===course.code)?.attendance;
 if(rate==null||rate>=80)break;
 streak++;
 }
 
 function forecast(end:number){
 const rates:number[]=[];
 for(let n=end;n>end-3;n--){
 const value=reports.get(n)?.data.courses.find(c=>c.code===course.code)?.attendance;
 if(value==null)break;
 rates.push(value);
 }
 return rates.length?rates.reduce((a,b)=>a+b,0)/rates.length:null;
 }
 let forecastStreak=0;
 for(let i=week;i>0;i--){
 const value=forecast(i);
 if(value===null||value>=80)break;
 forecastStreak++;
 }
 return {...course,streak,forecast:forecast(week),forecastStreak};
 })};
 });
}
