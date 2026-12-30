import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { z } from "zod";
import type { PreviousResult } from "../shared/studentPortal";

// ── UCI public model schema (2 features, standardised) ───────────────────────
const publicModelSchema = z.object({
  version: z.string(),
  status: z.literal("external_research_not_aiu_validated"),
  mean: z.array(z.number()).length(2),
  scale: z.array(z.number().positive()).length(2),
  coefficients: z.array(z.number()).length(2),
  intercept: z.number(),
  threshold: z.number().min(0).max(1),
  ranges: z.array(z.array(z.number()).length(2)).length(2),
  metrics: z.object({
    average_precision: z.number(),
    roc_auc: z.number(),
    brier: z.number(),
    precision: z.number(),
    recall: z.number(),
  }),
  test_prevalence: z.number(),
});

// ── Synthetic model schema (4 features, raw normalised values) ────────────────
const syntheticModelSchema = z.object({
  coefficients: z.array(z.number()).length(4),
  intercept: z.number(),
  threshold: z.number().min(0).max(1),
  feature_names: z.tuple([z.literal("Courses Enrolled"), z.literal("Pass Rate"), z.literal("GPA (Sem 1)"), z.literal("Attendance (Sem 1)")]),
  metrics: z.object({
    roc_auc: z.number(),
    precision: z.number(),
    recall: z.number(),
    f1_score: z.number(),
  }),
  training_info: z.object({
    dataset: z.literal("synthetic_500"),
    attendance_mean_fill: z.number().min(0).max(1),
    feature_count: z.literal(4),
  }).passthrough(),
});

type SyntheticModel = z.infer<typeof syntheticModelSchema>;
type PublicModel    = z.infer<typeof publicModelSchema>;

// ── Logistic probability helpers ─────────────────────────────────────────────

/** UCI model: standardise each input then apply coefficients */
export function logisticProbability(input: number[], model: PublicModel) {
  const terms = input.map((v, i) => (v - model.mean[i]) / model.scale[i] * model.coefficients[i]);
  return { probability: 1 / (1 + Math.exp(-(model.intercept + terms.reduce((a, b) => a + b, 0)))), terms };
}

/** Synthetic model: inputs already normalised; apply coefficients directly */
function syntheticLogisticProbability(input: number[], model: SyntheticModel) {
  const terms = input.map((v, i) => v * model.coefficients[i]);
  return { probability: 1 / (1 + Math.exp(-(model.intercept + terms.reduce((a, b) => a + b, 0)))), terms };
}

// ── Main prediction function ──────────────────────────────────────────────────

export async function publicPrediction(
  semester: string | undefined,
  results: Record<string, PreviousResult>,
  studentId?: string,
) {
  const empty = {
    status: "unavailable" as const,
    message: "",
    probability: null as number | null,
    review: false,
    version: "",
    source: null as "synthetic" | "uci" | null,
    evidence: [] as string[],
    metrics: null as SyntheticModel["metrics"] | PublicModel["metrics"] | null,
  };

  if (semester !== "Semester 2")
    return { ...empty, message: "This research model only covers the transition from Semester 1 to Semester 2. Other semesters need a separately validated model." };

  const first = Object.entries(results).filter(([p]) => p.endsWith(" Semester 1"));
  if (first.length !== 1)
    return { ...empty, message: "One complete, reviewed Semester 1 result is required. Multiple records need advisor reconciliation." };

  if (studentId && first[0][1].studentId && first[0][1].studentId.trim().toUpperCase() !== studentId.trim().toUpperCase())
    return { ...empty, message: "The result sheet identity does not match the current profile. Correct the record before estimating." };

  const record  = first[0][1];
  const courses = record.courses;

  if (!courses.length || new Set(courses.map(c => c.code.trim().toUpperCase())).size !== courses.length)
    return { ...empty, message: "The course list is empty or contains duplicates. Review it before estimating." };

  const passed = /^(A[+-]?|B[+-]?|C|C\+|P|PASS)$/i;
  const failed = /^(F|F\*|FAIL)$/i;
  if (courses.some(c => !passed.test(c.grade) && !failed.test(c.grade)))
    return { ...empty, message: "Some grades require institutional pass/fail clarification. No estimate was generated." };

  // ── Try synthetic 4-feature model first ──────────────────────────────────
  // Live completion predictions use the real UCI artifact exclusively.
  try {
    const model = publicModelSchema.parse(
      JSON.parse(await readFile(resolve(process.cwd(), "ml/public_model/model.json"), "utf8"))
    );

    const approvedCount = courses.filter(c => passed.test(c.grade)).length;
    const input = [courses.length, approvedCount / courses.length];

    if (input.some((v, i) => !Number.isFinite(v) || v < model.ranges[i][0] || v > model.ranges[i][1]))
      return { ...empty, message: "The supplied academic record is outside the training input range. No estimate was generated." };

    const { probability } = logisticProbability(input, model);

    return {
      ...empty,
      status: "external_research" as const,
      probability,
      review: probability >= model.threshold,
      version: model.version,
      source: "uci" as const,
      metrics: model.metrics,
      message:
        "External research estimate of not completing all Semester 2 enrolled units. " +
        "This is not a validated AIU failure or dropout probability. No automatic alert or academic decision is created.",
      evidence: [
        `${approvedCount} of ${courses.length} listed Semester 1 courses recorded as passed.`,
        `Course completion fraction: ${((approvedCount / courses.length) * 100).toFixed(0)}%.`,
        ...explainDifference(input,model.coefficients.map((c,i)=>c/model.scale[i]),model.mean,["Course count","Pass rate"]),
        `Only two inputs are used (courses, pass rate). Attendance and GPA are excluded from this model.`,
      ],
    };
  } catch {
    return { ...empty, message: "The trained model is unavailable. Progress records and advisor support still work." };
  }
}

function explainDifference(input:number[],weights:number[],reference:number[],names:string[]){
 const terms=input.map((x,i)=>({name:names[i],change:(x-reference[i])*weights[i]})).sort((a,b)=>Math.abs(b.change)-Math.abs(a.change));
 const top=terms[0];
 const baseline=input.length===2?'the UCI training averages':'a 4.0 GPA and all courses passed, holding attendance and workload fixed';
 return [Math.abs(top.change)<1e-8?'Inputs match the comparison values.':top.name+' made the largest '+(top.change>0?'upward':'downward')+' contribution compared with '+baseline+' (model log-odds). This comparison does not establish cause.'];
}

export async function demoScorer(){
 const model=syntheticModelSchema.parse(JSON.parse(await readFile(resolve(process.cwd(),"ml/synthetic_model/model.json"),"utf8")));
 return (term:{courses:unknown[];passed:number;gpa:number;attendance:number})=>{
 const count=term.courses.length;
 const {probability}=syntheticLogisticProbability([count,Math.round(term.passed/count*1000)/1000,term.gpa,term.attendance/100],model);
 return {score:probability,review:probability>=model.threshold,threshold:model.threshold};
 };
}