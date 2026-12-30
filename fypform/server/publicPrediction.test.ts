import { readFile } from "node:fs/promises";
import { describe,it,expect } from "vitest";
import { logisticProbability,publicPrediction } from "./publicPrediction";
describe("public prediction",()=>{
 it("matches Python probabilities",async()=>{
  const model=JSON.parse(await readFile('ml/public_model/model.json','utf8'));
  const examples=JSON.parse(await readFile('ml/public_model/parity.json','utf8'));
  for(const row of examples) expect(logisticProbability(row.input,model).probability).toBeCloseTo(row.probability,12);
 });
 it("abstains for first year without history and unsupported semesters",async()=>{
  expect((await publicPrediction('Semester 1',{})).probability).toBeNull();
  expect((await publicPrediction('Semester 3',{})).probability).toBeNull();
  expect((await publicPrediction('Semester 2',{})).probability).toBeNull();
 });
 it("does not guess ambiguous pass status",async()=>{
  expect((await publicPrediction('Semester 2',{'2025/2026 Semester 1':{cgpa:'3',courses:[{code:'X',name:'X',grade:'D'}]}})).probability).toBeNull();
 });
 it("scores complete supported history without attendance or GPA conversion",async()=>{
  const result=await publicPrediction('Semester 2',{'2025/2026 Semester 1':{cgpa:'',courses:Array.from({length:6},(_,i)=>({code:'C'+i,name:'Course '+i,grade:i<4?'A':'F'}))}});
  expect(result.status).toBe('external_research');expect(result.probability).toBeGreaterThan(0);expect(result.probability).toBeLessThan(1);
 });
});
