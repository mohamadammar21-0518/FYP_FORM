import { expect, it } from "vitest";
import { academicGoal } from "./academicGoal";
it("weights grade points by counted credits", () => {
  expect(academicGoal(3.42, 30, 15, 3.6)?.required).toBe(3.96);
  expect(academicGoal(3.42, 30, 15, 3.6)?.maximum).toBeCloseTo(3.6133);
  expect(academicGoal(3.42, 30, 15, 4)?.possible).toBe(false);
});
it("handles missing credits, the 4.0 boundary and minimum grades", () => {
  expect(academicGoal(4, 12, 12, 4)?.required).toBe(4);
  expect(academicGoal(3, 12, 0, 3)).toBeNull();
  expect(academicGoal(4, 40, 3, 2)?.required).toBe(0);
  expect(academicGoal(3, 10, 3, 3.01)?.required).toBe(3.05);
});
