"""Build Power BI-ready synthetic tables and held-out ML evaluation tables."""
import csv, json, random
from pathlib import Path
from datetime import date, timedelta
from sklearn.metrics import precision_recall_curve
from sklearn.calibration import calibration_curve
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'analytics' / 'output'

def write(name, rows):
    if not rows: raise ValueError(f'No rows for {name}')
    with (OUT / f'{name}.csv').open('w', newline='', encoding='utf-8-sig') as file:
        writer = csv.DictWriter(file, fieldnames=rows[0]); writer.writeheader(); writer.writerows(rows)

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    report = json.loads((ROOT/'ml/output/report.json').read_text())
    if report['source'] != ['synthetic']: raise ValueError('This demonstration exporter accepts synthetic data only.')
    with (ROOT/'ml/output/synthetic.csv').open() as f: source = list(csv.DictReader(f))
    with (ROOT/'ml/output/demo_predictions.csv').open() as f: predictions = list(csv.DictReader(f))
    by_id = {r['student_id']:r for r in source}
    rng = random.Random(42)
    students=[]; academic=[]; cases=[]
    for i,r in enumerate(source):
        sid=r['student_id']; advisor=f'ADVISOR-{i%10+1:02d}'
        students.append(dict(student_id=sid,advisor_id=advisor,programme='Demonstration programme',source='SYNTHETIC'))
        academic.append(dict(student_id=sid,term=int(r['term']),prior_gpa=r['prior_gpa'],gpa_change=r['gpa_change'],registered_credits=r['registered_credits'],repeat_courses=r['repeat_courses'],attendance=r['attendance'],source='SYNTHETIC'))
        if rng.random()<.35:
            created=date(2026,10,1)+timedelta(days=rng.randrange(50)); status=rng.choice(['new','reviewed','action_agreed','resolved'])
            responded='' if status=='new' else (created+timedelta(days=rng.randrange(1,8))).isoformat()
            cases.append(dict(case_id=len(cases)+1,student_id=sid,status=status,created_date=created.isoformat(),first_response_date=responded,due_date=(created+timedelta(days=14)).isoformat(),resolved_date=(created+timedelta(days=10)).isoformat() if status=='resolved' else '',source='SYNTHETIC'))
    write('Students',students);write('Academic',academic);write('Cases',cases)
    models=[]
    for name,value in report['results'].items():
        m=value.get('test',value)
        models.append(dict(model=name,precision=m['precision'],recall=m['recall'],alerts=m['alerts'],average_precision=m.get('pr_auc_average_precision',''),brier_score=m.get('brier_score',''),source='SYNTHETIC_TEST'))
    write('Models',models)
    selected=report['selected_by_validation']; threshold=report['results'][selected]['test']['threshold']
    rows=[dict(student_id=p['student_id'],actual=int(by_id[p['student_id']]['failed_any_course']),probability=float(p['research_probability']),predicted=int(float(p['research_probability'])>=threshold),model=selected,source='SYNTHETIC_TEST') for p in predictions]
    write('Predictions',rows)
    actual=[r['actual'] for r in rows];probs=[r['probability'] for r in rows]
    precision,recall,thresholds=precision_recall_curve(actual,probs)
    write('PrecisionRecall',[dict(point=i,precision=float(p),recall=float(r),threshold=float(thresholds[i]) if i<len(thresholds) else '',model=selected) for i,(p,r) in enumerate(zip(precision,recall))])
    observed,estimated=calibration_curve(actual,probs,n_bins=8,strategy='quantile')
    write('Calibration',[dict(bin=i+1,mean_probability=float(p),observed_rate=float(o),model=selected) for i,(p,o) in enumerate(zip(estimated,observed))])
    write('Confusion',[dict(actual=a,predicted=p,count=sum(r['actual']==a and r['predicted']==p for r in rows)) for a in [0,1] for p in [0,1]])
    (OUT/'manifest.json').write_text(json.dumps(dict(source='SYNTHETIC ONLY',seed=42,selected_model=selected,threshold=threshold,note='Operational cases are fictional. ML curves use held-out predictions. No AIU performance claim.'),indent=2))
    assert len({r['student_id'] for r in students})==len(students)
    assert all(c['student_id'] in by_id for c in cases)
    assert sum(1 for r in rows)==report['split_sizes']['test']
    print(f'Exported 8 reporting tables to {OUT}; relationship and test-size checks passed.')
if __name__=='__main__': main()
