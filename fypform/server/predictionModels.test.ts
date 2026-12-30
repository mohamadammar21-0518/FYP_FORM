import { readFile } from "node:fs/promises";
import { beforeEach, expect, it, vi } from "vitest";
import { publicPrediction } from "./publicPrediction";

vi.mock("node:fs/promises", async importOriginal => {
  const actual = await importOriginal<typeof import("node:fs/promises")>();
  return { ...actual, readFile: vi.fn(actual.readFile) };
});
const actual = await vi.importActual<typeof import("node:fs/promises")>("node:fs/promises");
const synthetic = {
  coefficients: [-0.1, -0.08, -2.5, -3.5], intercept: 9.4, threshold: 0.4,
  feature_names: ["Courses Enrolled", "Pass Rate", "GPA (Sem 1)", "Attendance (Sem 1)"],
  metrics: { roc_auc: 0.9, precision: 0.75, recall: 0.9, f1_score: 0.8 },
  training_info: { dataset: "synthetic_500", attendance_mean_fill: 0.88, feature_count: 4 },
};
const courses = Array.from({ length: 6 }, (_, i) => ({ code: "C" + i, name: "Course " + i, grade: i < 4 ? "A" : "F" }));
const predict = (gpa = "", cgpa = "") => publicPrediction("Semester 2", { "2025/2026 Semester 1": { gpa, cgpa, courses } });
beforeEach(() => {
  vi.mocked(readFile).mockImplementation(((path: Parameters<typeof readFile>[0], ...args: unknown[]) =>
    String(path).includes("synthetic_model") ? Promise.resolve(JSON.stringify(synthetic)) : actual.readFile(path, ...args as [])) as typeof readFile);
});

it("falls back to UCI when the synthetic model exists but GPA and CGPA are missing", async () => {
  const value = await predict();
  expect(value).toMatchObject({ status: "external_research", source: "uci", version: "uci697-completion-v1" });
  expect(value.probability).toBeGreaterThan(0);
  expect(value.evidence.join(" ")).toContain("Attendance and GPA are excluded");
});

it("uses UCI even when synthetic inputs and artifact exist", async () => {
 const a=await predict(); const b=await predict("3.2");
 expect(b.source).toBe("uci"); expect(b.probability).toBe(a.probability);
});

it.each(["invalid", "4.1", "3.2oops"])("falls back for invalid synthetic GPA %s", async gpa => {
  expect((await predict(gpa)).source).toBe("uci");
});

it("falls back when the synthetic artifact is invalid and abstains if neither artifact loads", async () => {
  vi.mocked(readFile).mockImplementation(((path: Parameters<typeof readFile>[0], ...args: unknown[]) =>
    String(path).includes("synthetic_model") ? Promise.resolve("{}") : actual.readFile(path, ...args as [])) as typeof readFile);
  expect((await predict("3.2")).source).toBe("uci");
  vi.mocked(readFile).mockRejectedValue(new Error("Missing models"));
  expect(await predict("3.2")).toMatchObject({ status: "unavailable", probability: null, source: null });
});
