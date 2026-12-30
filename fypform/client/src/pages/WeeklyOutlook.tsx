import {weeklyEstimates} from "@shared/weeklyModel";
import model from "@shared/weekly-model.json";

export function WeeklyOutlook({runs}:{runs:ReturnType<typeof weeklyEstimates>}){
  const latest=runs.at(-1);
  return <section className="portal-sheet">
    <h3>Weekly academic outlook</h3>
    <p>Experimental estimate of a simulated Semester 2 mark below 50. Trained on synthetic data. No AIU academic decision is made.</p>
    {!latest?<p>Requires a Semester 1 GPA and consecutive complete weekly reports starting in Week 1.</p>:<>
      <div className="portal-line"><strong>Week {latest.week} · {(latest.score*100).toFixed(1)}%</strong>
        <span>{latest.active?"Advisor review suggested":"Monitoring"}</span></div>
      <p>Prior GPA {latest.gpa.toFixed(2)} · This week {(100*latest.rate).toFixed(1)}% attendance · Recent average {(100*latest.recent).toFixed(1)}%</p>
      {runs.map(run=><div key={run.week} className="portal-course">
        Week {run.week} · {(100*run.score).toFixed(1)}%
        <meter aria-label={"Week "+run.week+" score"} min={0} max={1} value={run.score} high={model.threshold} optimum={0}/>
      </div>)}
      <small>Recalculated from saved reports, through Week 12. Each course has equal weight. Two consecutive scores at or above {(model.threshold*100).toFixed(0)}% suggest review. Two below clear the signal.</small>
    </>}
  </section>
}
