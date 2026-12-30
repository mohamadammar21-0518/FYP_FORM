import {formatIntake,intakeList} from "@shared/courses";

/** Two controls, one existing database value; no migration required. */
export function IntakeFields({value,onChange}:{value:string;onChange:(value:string)=>void}) {
  const [year="",month=""]=formatIntake(value).split(" ");
  const years=Array.from(new Set([...intakeList.map(v=>formatIntake(v).split(" ")[0]),...(year?[year]:[])])).sort().reverse();
  return <fieldset className="intake-fields">
    <legend>When did you join AIU?</legend>
    <div className="intake-fields-grid">
      <label>Intake year <span aria-hidden="true">*</span>
        <select required value={year} onChange={e=>onChange(e.target.value+" "+month)}>
          <option value="">Choose year</option>
          {years.map(y=><option key={y} value={y}>{y.slice(0,4)}</option>)}
        </select>
      </label>
      <label>Intake month <span aria-hidden="true">*</span>
        <select required value={month} onChange={e=>onChange(year+" "+e.target.value)}>
          <option value="">Choose month</option>
          <option value="March">March</option><option value="October">October</option>
        </select>
      </label>
    </div>
    <small>Your first intake, not your current semester.</small>
  </fieldset>;
}
