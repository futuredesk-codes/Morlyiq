import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeSelectedCdtCodes,
  recommendedStcForCdt,
} from "../src/services/cdt/cdtCatalogService.js";
import { policyServices } from "../src/services/stedi/eligibilityService.js";

test("maps CDT families to recommended Stedi service type codes", () => {
  assert.equal(recommendedStcForCdt("D0120"), "23");
  assert.equal(recommendedStcForCdt("D1110"), "41");
  assert.equal(recommendedStcForCdt("D2740"), "25");
  assert.equal(recommendedStcForCdt("D3310"), "26");
  assert.equal(recommendedStcForCdt("D4341"), "24");
  assert.equal(recommendedStcForCdt("D5950"), "27");
  assert.equal(recommendedStcForCdt("D6010"), "39");
  assert.equal(recommendedStcForCdt("D7140"), "40");
  assert.equal(recommendedStcForCdt("D9944"), "28");
});

test("normalizes, deduplicates, and caps visit procedure selections", () => {
  const input = [" d0120 ", "D0120", ...Array.from({ length: 12 }, (_, index) => `D${String(index + 100).padStart(4, "0")}`)];
  const selected = normalizeSelectedCdtCodes(input);
  assert.equal(selected[0], "D0120");
  assert.equal(selected.length, 10);
});

test("builds a general dental plus CDT request and mapped STC fallback", () => {
  const patient = { codes: ["D0120", "D1110", "D2740"] };
  assert.deepEqual(policyServices(patient), [
    { system: "STC", value: "35" },
    { system: "CDT", value: "D0120" },
    { system: "CDT", value: "D1110" },
    { system: "CDT", value: "D2740" },
  ]);
  assert.deepEqual(policyServices(patient, [], "stc_fallback"), [
    { system: "STC", value: "35" },
    { system: "STC", value: "23" },
    { system: "STC", value: "41" },
    { system: "STC", value: "25" },
  ]);
});
