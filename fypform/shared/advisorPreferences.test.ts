import { expect, it } from "vitest";
import { defaults, readPreferences, showUpdate } from "./advisorPreferences";

it("preserves saved booleans and rejects malformed device preferences", () => {
  expect(readPreferences("{")).toEqual(defaults);
  expect(
    readPreferences('{"weekly":false,"booking":"false","hidden":true}')
  ).toEqual({
    ...defaults,
    weekly: false,
    hidden: true,
  });
  expect(readPreferences(null)).toEqual(defaults);
});

it("filters weekly, booking and direct updates independently", () => {
  const settings = { ...defaults, booking: false, message: false };
  expect(
    ["message", "request", "cancel", "weekly"].filter(kind =>
      showUpdate(kind, settings)
    )
  ).toEqual(["weekly"]);
  expect(showUpdate("message", { ...defaults, weekly: false })).toBe(true);
  expect(showUpdate("request", { ...defaults, weekly: false })).toBe(true);
});
