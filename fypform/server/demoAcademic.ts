import {z} from "zod";
const points:Record<string,number>={F:0,"D-":7,D:10,"D+":13,"C-":17,C:20,"C+":23,"B-":27,B:30,"B+":33,"A-":37,A:40};
const grades=Object.keys(points);
const term=z.object({attendance:z.number().min(0).max(100),courses:z.array(z.object({code:z.string(),name:z.string(),grade:z.string().refine(g=>grades.includes(g)),credits:z.number().positive().int()})).min(1)});
export const demoSchema=z.object({student_id:z.string(),programme:z.string(),intake_year:z.number(),semester_1:term,semester_2:term});
export function academic(input:unknown){
 const s=demoSchema.parse(input);
 let total=0,credits=0;
 function calculate(t:z.infer<typeof term>){
 const units=t.courses.reduce((a,c)=>a+c.credits,0);
 const sum=()=>t.courses.reduce((a,c)=>a+c.credits*points[c.grade],0);
 // Upgrade the weakest synthetic grade one step at a time until cumulative points meet the floor.
 while(total+sum()<28*(credits+units)){
 const c=t.courses.reduce((a,b)=>points[a.grade]<=points[b.grade]?a:b);
 c.grade=grades[grades.indexOf(c.grade)+1];
 }
 total+=sum();credits+=units;
 return {...t,gpa:+(sum()/units/10).toFixed(2),cgpa:+(total/credits/10).toFixed(2),passed:t.courses.filter(c=>points[c.grade]>=20).length};
 }
 return {...s,semester_1:calculate(s.semester_1),semester_2:calculate(s.semester_2)};
}