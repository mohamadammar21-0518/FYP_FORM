import model from "./weekly-model.json";
import type {weeklyHistory} from "./progress";
import type {PreviousResult} from "./studentPortal";

export function weeklyReadiness(history:ReturnType<typeof weeklyHistory>,results:Record<string,PreviousResult>,semester?:string){
 const prior=Object.keys(results).filter(k=>k.endsWith(" Semester 1")).sort().at(-1);
 const raw=prior?results[prior].gpa:null;
 const gpaReady=raw!=null&&String(raw).trim()!==""&&Number.isFinite(Number(raw))&&Number(raw)>=0&&Number(raw)<=4;
 if(semester!=="Semester 2")return {gpaReady,ready:false,reason:"semester",message:"This experimental model supports Semester 2 only."};
 if(!gpaReady)return {gpaReady,ready:false,reason:"gpa",message:"Add the GPA from your Semester 1 result sheet."};
 const weeks=[...history].sort((a,b)=>a.week-b.week);
 for(let week=1;week<=Math.min(12,Math.max(1,...weeks.map(w=>w.week)));week++){
   const row=weeks.find(w=>w.week===week);
   if(!row)return {gpaReady,ready:false,reason:"week",message:`Save the missing Week ${week} attendance report. Reports must start at Week 1.`};
   if(!row.courses.length||row.courses.some(c=>c.attendance==null||!Number.isFinite(c.attendance)||c.attendance<0||c.attendance>100))return {gpaReady,ready:false,reason:"incomplete",message:`Week ${week} has missing attendance. Complete or correct that report.`};
 }
 return {gpaReady,ready:true,reason:"ready",message:"Weekly attendance is ready for estimation."};
}

export function weeklyProbability(inputs:number[]){
  const logit=model.coefficients.reduce((sum,weight,index)=>sum+weight*inputs[index],model.intercept);
  return 1/(1+Math.exp(-logit));
}

export function weeklyEstimates(history:ReturnType<typeof weeklyHistory>,results:Record<string,PreviousResult>,semester?:string){
  const prior=Object.keys(results).filter(k=>k.endsWith(" Semester 1")).sort().at(-1);
  const raw=prior?results[prior].gpa:null;
  const gpa=Number(raw);
  const runs:{week:number;score:number;rate:number;recent:number;gpa:number;active:boolean}[]=[];
  if(semester!=="Semester 2"||raw==null||String(raw).trim()===""||!Number.isFinite(gpa)||gpa<0||gpa>4)return runs;
  const rates:number[]=[];
  const mean=(values:number[])=>values.reduce((a,b)=>a+b,0)/values.length;
  let active=false;
  for(const row of [...history].reverse()){
    if(row.week!==rates.length+1||row.week>12||!row.courses.length||row.courses.some(c=>c.attendance==null||!Number.isFinite(c.attendance)||c.attendance<0||c.attendance>100))break;
    const rate=mean(row.courses.map(c=>Number(c.attendance)))/100;
    rates.push(rate);
    const recent=mean(rates.slice(-3));
    const score=weeklyProbability([gpa,rate,recent,mean(rates)]);
    const previous=runs.at(-1);
    if(previous&&(previous.score>=model.threshold)===(score>=model.threshold))active=score>=model.threshold;
    runs.push({week:row.week,score,rate,recent,gpa,active});
  }
  return runs;
}
