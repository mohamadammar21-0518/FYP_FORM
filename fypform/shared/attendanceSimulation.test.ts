import {it,expect} from 'vitest';
import {analyseAttendance,simulationView} from './attendanceSimulation';
it('alerts after two weeks, strengthens at three and resolves on recovery',()=>{
 expect(simulationView(1).courses[1].alert).toBe('none');
 expect(simulationView(2).courses[1].alert).toBe('meet_advisor');
 expect(simulationView(3).courses[1].alert).toBe('urgent_review');
 expect(simulationView(4).courses[1].alert).toBe('none');
});
it('missing weeks do not become absences or consecutive low weeks',()=>{
 expect(analyseAttendance([{week:1,attended:5,scheduled:10},{week:3,attended:5,scheduled:10}]).streak).toBe(1);
 expect(analyseAttendance([{week:1,attended:5,scheduled:10},{week:2,attended:null,scheduled:10}]).streak).toBe(0);
});
it('uses hours for cumulative attendance and bounds projected percentages',()=>{
 const result=analyseAttendance([{week:1,attended:5,scheduled:10},{week:2,attended:20,scheduled:20}]);
 expect(result.cumulative).toBeCloseTo(100*25/30);
 for(let w=1;w<=12;w++)for(const c of simulationView(w).courses){expect(c.projection).toBeGreaterThanOrEqual(0);expect(c.projection).toBeLessThanOrEqual(100);}
});

import {weeklyHistory} from './progress';
it('keeps projected and actual alerts separate through recovery',()=>{
 expect(simulationView(4).courses[1]).toMatchObject({streak:0,forecastStreak:4});
 expect(simulationView(12).courses[1].forecastStreak).toBe(0);
});
it('recomputes consecutive forecasts after corrections, gaps and missing values',()=>{
 const row=(id:number,week:number,attendance:number|null)=>({id,data:{week,date:'2026-01-01',courses:[{code:'ABC',credits:null,attendance,repeat:false}]}});
 const first=row(1,1,50),second=row(2,2,90);
 expect(weeklyHistory([first,second])[0].courses[0]).toMatchObject({forecast:70,forecastStreak:2,streak:0});
 expect(weeklyHistory([first,second,row(3,1,80)])[0].courses[0].forecastStreak).toBe(0);
 for(const rows of [[first,row(3,3,60)],[first,row(2,2,null),row(3,3,60)]])expect(weeklyHistory(rows)[0].courses[0].forecastStreak).toBe(1);
});
