import { describe, expect, it } from "vitest";
import { progressInput, supportInsights } from "./progress";
const result = (gpa: string, grade: string) => ({ gpa, cgpa: gpa, courses: [{ code: "CS101", name: "Computing", grade }] });
describe("manual progress", () => {
  it("keeps missing attendance separate from zero", () => {
    const snapshot = { date: "2026-01-01", courses: [{ code: "CS101", credits: null, attendance: null, repeat: false }] };
    expect(progressInput.parse(snapshot).courses[0].attendance).toBeNull();
    expect(supportInsights({}, snapshot).some(i => i.kind === "attendance")).toBe(false);
    snapshot.courses[0].attendance = 0 as never;
    expect(supportInsights({}, snapshot).some(i => i.kind === "attendance")).toBe(true);
  });
  it("recognizes academic concerns without any attendance", () => {
    const items = supportInsights({ "2025/2026 Semester 1": result("3.5", "A"), "2025/2026 Semester 2": result("2.8", "F") });
    expect(items.map(i => i.id)).toContain("gpa-change");
    expect(items.map(i => i.id)).toContain("previous-failures");
  });
  it("does not keep a failure alert after a later pass", () => {
    expect(supportInsights({ "2025/2026 Semester 1": result("2", "F"), "2025/2026 Semester 2": result("3", "B") }).map(i => i.id)).not.toContain("previous-failures");
  });
  it("rejects future dates and duplicate courses", () => {
    const course = { code: "CS101", credits: 3, attendance: null, repeat: false };
    expect(progressInput.safeParse({ date: "2999-01-01", courses: [course] }).success).toBe(false);
    expect(progressInput.safeParse({ date: "2026-01-01", courses: [course, course] }).success).toBe(false);
  });
});

import {weeklyHistory} from './progress';
it('tracks consecutive weeks and respects missing reports and corrections',()=>{
 const row=(id:number,week:number,attendance:number|null)=>({id,data:{date:'2025-01-01',week,courses:[{code:'CS',credits:null,attendance,repeat:false}]}});
 const rows=[row(1,1,60),row(2,2,70),row(3,3,75)];
 expect(weeklyHistory(rows)[0].courses[0].streak).toBe(3);
 for(const rate of [null,80])expect(weeklyHistory([...rows,row(4,2,rate)])[0].courses[0].streak).toBe(1);
 expect(weeklyHistory([rows[0],rows[2]])[0].courses[0].streak).toBe(1);
});
