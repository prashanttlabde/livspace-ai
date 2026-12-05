import { describe, expect, it } from "vitest";
import { SAMPLE_LABEL } from "@/lib/sample";

describe("setup", () => {
  it("has the sample-data label", () => {
    expect(SAMPLE_LABEL).toContain("Not a Livspace quote");
  });
});
