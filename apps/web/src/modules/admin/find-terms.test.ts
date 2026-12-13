import { describe, expect, it } from "vitest";
import { findTerms } from "./find-terms";

describe("findTerms", () => {
  it("splits what was typed into words", () => {
    expect(findTerms("  Jane   Doe ")).toEqual(["jane", "doe"]);
  });

  it("finds nothing for nothing typed", () => {
    expect(findTerms("   ")).toEqual([]);
  });

  it("drops one-letter words beside longer ones, but keeps a lone letter", () => {
    expect(findTerms("jane d")).toEqual(["jane"]);
    expect(findTerms("j")).toEqual(["j"]);
  });

  it("drops repeats and keeps at most four words", () => {
    expect(findTerms("a bb bb cc dd ee ff")).toEqual(["bb", "cc", "dd", "ee"]);
  });
});
