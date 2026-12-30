import {expect,it} from "vitest";
import {parseResultText} from "../client/src/lib/resultPdf";
it("reads the practice ID and credits before grades",()=>{
 const sheet=parseResultText("Student ID No. : AIUCFGS0021\nCourse Code Course Name Credits Grade\nCFG200 Communication 3 A\nCFG201 Critical Thinking 3 B+\nRegistered Units : 6\nGPA : 3.50");
 expect(sheet.studentId).toBe("AIUCFGS0021");
 expect(sheet.courses).toMatchObject([{code:"CFG200",name:"Communication",credits:"3",grade:"A"},{code:"CFG201",name:"Critical Thinking",credits:"3",grade:"B+"}]);
});
it("preserves numbered titles with grades before credits or no credits",()=>{
 expect(parseResultText("Student ID: AIU 24102204\nMPU3412 Social Business 1 A- 2\nGPA: 3.4").courses[0]).toMatchObject({name:"Social Business 1",grade:"A-",credits:"2"});
 expect(parseResultText("MPU3412 Social Business 1 A-").courses[0].name).toBe("Social Business 1");
});
