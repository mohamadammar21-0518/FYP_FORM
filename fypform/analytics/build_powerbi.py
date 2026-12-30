"""Generate an editable Power BI project using CSV-backed import tables."""
import csv,json,uuid
from pathlib import Path
ROOT=Path(__file__).resolve().parent
OUT=ROOT/'powerbi'; REPORT=OUT/'StudentSuccess.Report'; MODEL=OUT/'StudentSuccess.SemanticModel'
def dump(p,data):
 p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(data,indent=2),encoding='utf-8')
def lit(v): return {'expr':{'Literal':{'Value':str(v).lower() if isinstance(v,bool) else "'"+str(v).replace("'","''")+"'"}}}
strings={'student_id','advisor_id','programme','source','status','model'}
dates={'created_date','first_response_date','due_date','resolved_date'}
ints={'term','repeat_courses','case_id','actual','predicted','alerts','point','bin','count'}
tables=[]
for path in sorted((ROOT/'output').glob('*.csv')):
 name=path.stem
 with path.open(encoding='utf-8-sig') as f: fields=next(csv.reader(f))
 columns=[];types=[]
 for col in fields:
  typ='string' if col in strings else 'dateTime' if col in dates else 'int64' if col in ints else 'double'
  columns.append(dict(name=col,dataType=typ,sourceColumn=col,summarizeBy='none' if typ in ['string','dateTime'] else 'sum'))
  types.append('{"'+col+'", '+('type text' if typ=='string' else 'type date' if typ=='dateTime' else 'Int64.Type' if typ=='int64' else 'type number')+'}')
 source=['let',f'  Source = Csv.Document(File.Contents("{path.resolve()}"),[Delimiter=",", Encoding=65001, QuoteStyle=QuoteStyle.Csv]),','  Headers = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),','  Blanks = Table.ReplaceValue(Headers,"",null,Replacer.ReplaceValue,Table.ColumnNames(Headers)),','  Typed = Table.TransformColumnTypes(Blanks,{'+','.join(types)+'},"en-US")','in Typed']
 tables.append(dict(name=name,columns=columns,partitions=[dict(name=name,mode='import',source=dict(type='m',expression=source))]))
byname={t['name']:t for t in tables}
for line in (ROOT/'measures.dax').read_text(encoding='utf-8-sig').splitlines():
 if not line.strip() or line.startswith('//'):continue
 name,expression=line.split(' = ',1)
 table='Predictions' if any(x in name for x in ['positives','negatives']) or name in ['Precision','Recall','Brier score'] else 'Cases' if 'cases' in name.lower() or 'response' in name.lower() or 'Resolution' in name else 'Academic' if name!='Students' else 'Students'
 byname[table].setdefault('measures',[]).append(dict(name=name,expression=expression,formatString='0.00' if name in ['Average prior GPA','Average first response days','Brier score'] else '0.0%' if name in ['Precision','Recall','Resolution share','Attendance reporting coverage'] else '0'))
byname['Academic']['columns'].append(dict(name='GPA band',dataType='string',type='calculated',expression='IF(ISBLANK(Academic[prior_gpa]), "Not reported", FORMAT(FLOOR(Academic[prior_gpa],0.5),"0.0") & "–" & FORMAT(MIN(4,FLOOR(Academic[prior_gpa],0.5)+0.5),"0.0"))'))
relationships=[dict(name=str(uuid.uuid4()),fromTable=t,fromColumn='student_id',toTable='Students',toColumn='student_id',crossFilteringBehavior='oneDirection') for t in ['Academic','Cases','Predictions']]
dump(MODEL/'model.bim',dict(name='StudentSuccess',compatibilityLevel=1600,model=dict(culture='en-US',defaultPowerBIDataSourceVersion='powerBI_V3',tables=tables,relationships=relationships)))
dump(MODEL/'definition.pbism',{'version':'1.0','settings':{}})
dump(OUT/'StudentSuccess.pbip',{'version':'1.0','artifacts':[{'report':{'path':'StudentSuccess.Report'}}],'settings':{'enableAutoRecovery':True}})
dump(REPORT/'definition.pbir',{'version':'4.0','datasetReference':{'byPath':{'path':'../StudentSuccess.SemanticModel'}}})
BASE='https://developer.microsoft.com/json-schemas/fabric/item/report/definition/'
dump(REPORT/'definition/version.json',{'$schema':BASE+'versionMetadata/1.0.0/schema.json','version':'2.0.0'})
dump(REPORT/'definition/report.json',{'$schema':BASE+'report/1.0.0/schema.json','layoutOptimization':'None','themeCollection':{}})
pages=[]
def page(name,title):
 pages.append(name);path=REPORT/'definition/pages'/name
 dump(path/'page.json',{'$schema':BASE+'page/1.0.0/schema.json','name':name,'displayName':title,'displayOption':'FitToPage','width':1280,'height':800})
 return path
counter=0
def visual(page,kind,title,x,y,w,h,roles):
 global counter
 counter+=1;name=f'visual{counter:03d}';qs={}
 for role,fields in roles.items():
  projections=[]
  for table,column,aggregation in fields:
   field={('Measure' if aggregation=='measure' else 'Column'):{'Expression':{'SourceRef':{'Entity':table}},'Property':column}}
   if isinstance(aggregation,int):field={'Aggregation':{'Expression':field,'Function':aggregation}}
   projections.append({'field':field,'queryRef':f'{table}.{column}.{aggregation}','nativeQueryRef':column})
  qs[role]={'projections':projections}
 dump(page/'visuals'/name/'visual.json',{'$schema':BASE+'visualContainer/2.1.0/schema.json','name':name,'position':{'x':x,'y':y,'width':w,'height':h,'z':counter,'tabOrder':counter},'visual':{'visualType':kind,'query':{'queryState':qs},'visualContainerObjects':{'title':[{'properties':{'show':lit(True),'text':lit(title),'fontSize':{'expr':{'Literal':{'Value':'14D'}}}}}]}}})
def card(p,title,t,m,x):visual(p,'card',title,x,15,290,125,{'Values':[(t,m,'measure')]})
p=page('academic','01 · Academic progress — SYNTHETIC')
card(p,'Students','Students','Students',20);card(p,'Average prior GPA','Academic','Average prior GPA',335);card(p,'Attendance reporting coverage','Academic','Attendance reporting coverage',650)
visual(p,'slicer','Filter semester group',970,15,290,125,{'Values':[('Academic','term',None)]})
visual(p,'clusteredColumnChart','Prior GPA distribution • missing is separate',20,170,600,285,{'Category':[('Academic','GPA band',None)],'Y':[('Academic','student_id',2)]})
visual(p,'clusteredBarChart','Repeat-course load',650,170,610,285,{'Category':[('Academic','repeat_courses',None)],'Y':[('Academic','student_id',2)]})
visual(p,'tableEx','Academic records • fictional checkpoints, not longitudinal trends',20,480,1240,290,{'Values':[('Academic',c,None) for c in ['student_id','prior_gpa','registered_credits','attendance','repeat_courses']]})
p=page('advising','02 · Advising CRM — SYNTHETIC')
card(p,'Open support cases','Cases','Open cases',20);card(p,'Overdue at 14 Dec 2026','Cases','Overdue cases',335);card(p,'First response • days','Cases','Average first response days',650)
visual(p,'slicer','Assigned advisor',970,15,290,125,{'Values':[('Students','advisor_id',None)]})
visual(p,'clusteredBarChart','Support cases by status',20,170,600,285,{'Category':[('Cases','status',None)],'Y':[('Cases','case_id',2)]})
visual(p,'clusteredColumnChart','Open cases by advisor',650,170,610,285,{'Category':[('Students','advisor_id',None)],'Y':[('Cases','Open cases','measure')]})
visual(p,'tableEx','Case review • select an advisor to filter',20,480,1240,290,{'Values':[('Cases',c,None) for c in ['case_id','student_id','status','created_date','due_date','first_response_date']]})
p=page('research','03 · ML research — NOT AIU ACCURACY')
card(p,'Selected model • precision','Predictions','Precision',20);card(p,'Selected model • recall','Predictions','Recall',335);card(p,'Brier score • lower is better','Predictions','Brier score',650)
visual(p,'clusteredBarChart','Model comparison • fixed held-out test',20,170,600,285,{'Category':[('Models','model',None)],'Y':[('Models','precision',1),('Models','recall',1)]})
visual(p,'lineChart','Precision–recall curve • synthetic outcomes',650,170,610,285,{'Category':[('PrecisionRecall','recall',None)],'Y':[('PrecisionRecall','precision',1)]})
visual(p,'lineChart','Calibration • predicted versus observed',20,480,600,290,{'Category':[('Calibration','mean_probability',None)],'Y':[('Calibration','observed_rate',1)]})
visual(p,'tableEx','Confusion matrix • actual and predicted outcomes',650,480,610,290,{'Values':[('Confusion','actual',None),('Confusion','predicted',None),('Confusion','count',0)]})
dump(REPORT/'definition/pages/pages.json',{'$schema':BASE+'pagesMetadata/1.0.0/schema.json','pageOrder':pages,'activePageName':pages[0]})
print(f'Created {OUT / "StudentSuccess.pbip"}: {len(tables)} tables, {len(pages)} pages, {counter} visuals.')
