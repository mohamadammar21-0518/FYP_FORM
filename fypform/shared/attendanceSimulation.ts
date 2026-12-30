export type SimWeek = { week: number; scheduled: number; attended: number | null };
export type SimCourse = { code: string; name: string; weeks: SimWeek[] };
export const simulationCourses = [
 {code:'SIM101',name:'Statistics · declining attendance'},
 {code:'SIM102',name:'Programming · recovery'},
 {code:'SIM103',name:'Communication · steady attendance'},
];
export function generateWeek(index:number,week:number):SimWeek {
 const patterns=[[10,7,6,5,6,7,8,9,9,10,10,10],[6,6,6,9,10,10,10,10,10,10,10,10],[9,10,9,10,9,10,9,10,9,10,9,10]];
 return {week,scheduled:10,attended:patterns[index][week-1]};
}
export function analyseAttendance(weeks:SimWeek[]) {
 const sorted=[...weeks].sort((a,b)=>a.week-b.week);
 let streak=0,previous=0;
 for(const row of sorted){
  if(row.week!==previous+1)streak=0;
  streak=row.attended!==null&&row.scheduled>0&&row.attended/row.scheduled<.8?streak+1:0;previous=row.week;
 }
 const known=sorted.filter(w=>w.attended!==null&&w.scheduled>0);
 const hours=known.reduce((n,w)=>n+w.scheduled,0), attended=known.reduce((n,w)=>n+w.attended!,0);
 const recent=known.slice(-3);const recentHours=recent.reduce((n,w)=>n+w.scheduled,0);
 const recentRate=recentHours?recent.reduce((n,w)=>n+w.attended!,0)/recentHours:null;
 const remaining=Math.max(0,12-(sorted.at(-1)?.week??0))*10;
 return {streak,cumulative:hours?attended/hours*100:null,
  projection:recentRate===null?null:(attended+remaining*recentRate)/(hours+remaining)*100,
  bestCase:hours?(attended+remaining)/(hours+remaining)*100:null,
  alert:streak>=3?'urgent_review':streak>=2?'meet_advisor':'none',
  complete:sorted.length===known.length};
}
export function simulationView(week:number) {
 return {week,totalWeeks:12,source:'synthetic' as const,courses:simulationCourses.map((c,index)=>{
  const weeks=Array.from({length:week},(_,i)=>generateWeek(index,i+1));
  
 let forecastStreak=0;
 for(let i=week;i>0;i--){
 const projection=analyseAttendance(weeks.slice(0,i)).projection;
 if(projection===null||projection>=80)break;
 forecastStreak++;
 }
 return {...c,weeks,...analyseAttendance(weeks),forecastStreak,alertId:c.code};
 })};
}
