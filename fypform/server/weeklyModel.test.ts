import {expect,it} from "vitest";
import {weeklyEstimates,weeklyProbability} from "../shared/weeklyModel";
import model from "../shared/weekly-model.json";

function estimate(rates:(number|null)[],semester="Semester 2",gpa="3.0"){
  const history=rates.map((attendance,i)=>({week:i+1,courses:[{attendance}]})).reverse();
  return weeklyEstimates(history as Parameters<typeof weeklyEstimates>[0],
    {"2025/2026 Semester 1":{gpa}} as Parameters<typeof weeklyEstimates>[1],semester);
}
it("matches the Python model export",()=>{
  expect(weeklyProbability(model.example.inputs)).toBeCloseTo(model.example.probability,12);
});
it("requires two elevated weeks and two lower weeks to clear",()=>{
  const runs=estimate([50,50,100,100,100]);
  expect(runs.map(r=>r.score>=model.threshold)).toEqual([true,true,true,false,false]);
  expect(runs.map(r=>r.active)).toEqual([false,true,true,true,false]);
});
it("stops at incomplete weeks and excludes unsupported records",()=>{
  expect(estimate([80,null,90])).toHaveLength(1);
  expect(estimate([101])).toEqual([]);
  expect(estimate([90],"Semester 3")).toEqual([]);
  expect(estimate([90],"Semester 2","")).toEqual([]);
});
