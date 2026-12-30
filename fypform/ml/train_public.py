"""UCI 697: first-semester academic completion -> second-semester incomplete units."""
import csv,json,hashlib
from pathlib import Path
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.dummy import DummyClassifier
from sklearn.metrics import average_precision_score,brier_score_loss,precision_score,recall_score,roc_auc_score
ROOT=Path(__file__).parent
p=ROOT/'data/uci697/data.csv'
with p.open(encoding='utf-8-sig') as f: raw=list(csv.DictReader(f,delimiter=';'))
rows=list({tuple(r.values()):r for r in raw}.values())
def num(r,sem,field): return int(r[f'Curricular units {sem} sem ({field})'])
valid=[r for r in rows if 0<num(r,'1st','enrolled')<=30 and 0<=num(r,'1st','approved')<=num(r,'1st','enrolled') and 0<num(r,'2nd','enrolled') and 0<=num(r,'2nd','approved')<=num(r,'2nd','enrolled')]
x=np.array([[num(r,'1st','enrolled'),num(r,'1st','approved')/num(r,'1st','enrolled')] for r in valid]);y=np.array([int(num(r,'2nd','approved')<num(r,'2nd','enrolled')) for r in valid])
indices=np.arange(len(y));train,rest=train_test_split(indices,test_size=.4,stratify=y,random_state=42);val,test=train_test_split(rest,test_size=.5,stratify=y[rest],random_state=42)
assert not set(train)&set(test) and not set(train)&set(val) and not set(val)&set(test)
model=make_pipeline(StandardScaler(),LogisticRegression(max_iter=1000,random_state=42));model.fit(x[train],y[train])
threshold=float(np.quantile(model.predict_proba(x[val])[:,1],.75))
def metrics(prob):
 return dict(average_precision=float(average_precision_score(y[test],prob)),roc_auc=float(roc_auc_score(y[test],prob)),brier=float(brier_score_loss(y[test],prob)),precision=float(precision_score(y[test],prob>=threshold,zero_division=0)),recall=float(recall_score(y[test],prob>=threshold,zero_division=0)),alerts=int(sum(prob>=threshold)))
scaler,lr=model.steps[0][1],model.steps[1][1]
artifact=dict(version='uci697-completion-v1',source='UCI 697',doi='10.24432/C5MC89',license='CC BY 4.0',source_sha256=hashlib.sha256(p.read_bytes()).hexdigest(),target='Semester 2 approved units fewer than enrolled units',features=['semester1_enrolled_count','semester1_approved_fraction'],mean=scaler.mean_.tolist(),scale=scaler.scale_.tolist(),coefficients=lr.coef_[0].tolist(),intercept=float(lr.intercept_[0]),threshold=threshold,ranges=[[float(x[train,i].min()),float(x[train,i].max())] for i in range(2)],status='external_research_not_aiu_validated',metrics=metrics(model.predict_proba(x[test])[:,1]),baseline=metrics(np.full(len(test),float(y[train].mean()))),counts=dict(raw=len(raw),deduplicated=len(rows),eligible=len(valid),train=len(train),validation=len(val),test=len(test)),test_prevalence=float(y[test].mean()),limitations=['Random student-row split: no cohort dates available; not temporal validation.','No attendance, GPA conversion, demographics or second-semester predictors.','Incomplete units may reflect withdrawal or non-completion, not necessarily failed exams.','Transfer to AIU has not been validated. No automatic academic decisions.'])
out=ROOT/'public_model';out.mkdir(exist_ok=True)
(out/'model.json').write_text(json.dumps(artifact,indent=2))
fixtures=[dict(input=a.tolist(),probability=float(b)) for a,b in zip(x[test][:20],model.predict_proba(x[test][:20])[:,1])];(out/'parity.json').write_text(json.dumps(fixtures,indent=2))
with (out/'evaluation.csv').open('w',newline='') as f:
 w=csv.writer(f);w.writerow(['row_index','actual','probability','split']);w.writerows((int(i),int(y[i]),float(prob),'test') for i,prob in zip(test,model.predict_proba(x[test])[:,1]))
print(json.dumps({'counts':artifact['counts'],'test_metrics':artifact['metrics'],'baseline':artifact['baseline']},indent=2))
