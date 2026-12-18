import { CdtCode } from "../../models/admin/CdtCode.js";

export const normalizeCdtCode = (value) => String(value || "").trim().toUpperCase();
export const isCdtCode = (value) => /^D\d{4}$/.test(normalizeCdtCode(value));

export const recommendedStcForCdt = (value) => {
  const code = normalizeCdtCode(value);
  if (!isCdtCode(code)) return "";
  if (/^D59\d{2}$/.test(code)) return "27";
  return ({ 0: "23", 1: "41", 2: "25", 3: "26", 4: "24", 5: "39", 6: "39", 7: "40", 9: "28" })[code[1]] || "";
};

// Rows created before catalogue review states existed remain selectable.
export const activeCdtFilter = { $or: [{ status: "active" }, { status: { $exists: false } }] };

export const normalizeSelectedCdtCodes = (values) => [
  ...new Set((Array.isArray(values) ? values : []).map(normalizeCdtCode).filter(Boolean)),
].slice(0, 10);

export const resolveActiveCdtCodes = async (values) => {
  const selected = normalizeSelectedCdtCodes(values);
  if (!selected.length) return { selected, entries: [], invalid: [] };
  const entries = await CdtCode.find({ code: { $in: selected }, ...activeCdtFilter })
    .select("code description defaultCoverage frequency stcCode source status")
    .lean();
  const found = new Set(entries.map((entry) => entry.code));
  return { selected, entries, invalid: selected.filter((code) => !found.has(code)) };
};

export const observeCdtCodesFromEligibility = async (policyResults) => {
  const observed = new Set();
  (policyResults || []).forEach((result) => (result?.benefits || []).forEach((benefit) => {
    if (String(benefit?.service?.system || "").toUpperCase() !== "CDT") return;
    const code = normalizeCdtCode(benefit?.service?.code);
    if (isCdtCode(code)) observed.add(code);
  }));
  if (!observed.size) return;

  const now = new Date();
  await CdtCode.bulkWrite([...observed].map((code) => ({
    updateOne: {
      filter: { code },
      update: {
        $setOnInsert: {
          code,
          description: "Pending admin review",
          defaultCoverage: 0,
          frequency: "-",
          stcCode: recommendedStcForCdt(code),
          source: "stedi_observed",
          status: "pending_review",
        },
        $set: { lastObservedAt: now },
        $inc: { observedCount: 1 },
      },
      upsert: true,
    },
  })));
};
