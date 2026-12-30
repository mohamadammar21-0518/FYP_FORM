import { expect, it } from "vitest";
import { linkSourceCitations, officialSources } from "./assistantSources";
import { retrieveKnowledge } from "../server/assistantKnowledge";
it("links only known official citations", () => {
  expect(linkSourceCitations("See [AIU-GRADES].")).toContain("#page=19");
  expect(linkSourceCitations("[AIU-INVENTED]")).toBe("[AIU-INVENTED]");
  for (const source of officialSources) expect(new URL(source.url!).hostname).toBe("aiu.edu.my");
});
it("retrieves integrity guidance for plagiarism rather than claiming missing policy", () => {
  expect(retrieveKnowledge("Explain plagiarism and generative AI acknowledgment").map(item => item.id)).toContain("AIU-INTEGRITY");
});
