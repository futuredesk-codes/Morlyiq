import "dotenv/config";
import mongoose from "mongoose";
import { CdtCode } from "../../models/admin/CdtCode.js";
import { recommendedStcForCdt } from "../../services/cdt/cdtCatalogService.js";

const frequency = "2x / 12 mo";

const defaults = [
  // Diagnostic & Preventive — 100%
  { code: "D0120", description: "Periodic oral evaluation", defaultCoverage: 100, frequency },
  { code: "D0150", description: "Comprehensive oral evaluation", defaultCoverage: 100, frequency },
  { code: "D0210", description: "Complete series of intraoral radiographs", defaultCoverage: 100, frequency },
  { code: "D0330", description: "Panoramic radiographic image", defaultCoverage: 100, frequency },
  { code: "D0270", description: "Bitewing radiograph — single image", defaultCoverage: 100, frequency },
  { code: "D0272", description: "Bitewing radiographs — two images", defaultCoverage: 100, frequency },
  { code: "D0273", description: "Bitewing radiographs — three images", defaultCoverage: 100, frequency },
  { code: "D0274", description: "Bitewing radiographs — four images", defaultCoverage: 100, frequency },
  { code: "D1110", description: "Prophylaxis — adult", defaultCoverage: 100, frequency },
  { code: "D1120", description: "Prophylaxis — child", defaultCoverage: 100, frequency },
  { code: "D1206", description: "Topical fluoride varnish", defaultCoverage: 100, frequency },
  { code: "D1208", description: "Topical fluoride application", defaultCoverage: 100, frequency },
  { code: "D1351", description: "Sealant — per tooth", defaultCoverage: 100, frequency },

  // Basic — 80%
  { code: "D3310", description: "Root canal therapy — anterior tooth", defaultCoverage: 80, frequency },
  { code: "D3320", description: "Root canal therapy — premolar tooth", defaultCoverage: 80, frequency },
  { code: "D3330", description: "Root canal therapy — molar tooth", defaultCoverage: 80, frequency },
  { code: "D4341", description: "Periodontal scaling and root planing — four or more teeth", defaultCoverage: 80, frequency },
  { code: "D4342", description: "Periodontal scaling and root planing — one to three teeth", defaultCoverage: 80, frequency },
  { code: "D4910", description: "Periodontal maintenance", defaultCoverage: 80, frequency },
  { code: "D7140", description: "Simple extraction — erupted tooth", defaultCoverage: 80, frequency },
  { code: "D7210", description: "Surgical extraction — erupted tooth", defaultCoverage: 80, frequency },
  { code: "D7220", description: "Removal of impacted tooth — soft tissue", defaultCoverage: 80, frequency },
  { code: "D7230", description: "Removal of impacted tooth — partially bony", defaultCoverage: 80, frequency },
  { code: "D7240", description: "Removal of impacted tooth — completely bony", defaultCoverage: 80, frequency },
  { code: "D7250", description: "Removal of residual tooth roots", defaultCoverage: 80, frequency },

  // Major — 50%
  { code: "D2740", description: "Crown — porcelain or ceramic", defaultCoverage: 50, frequency },
  { code: "D2750", description: "Crown — porcelain fused to high noble metal", defaultCoverage: 50, frequency },
  { code: "D6750", description: "Bridge abutment crown — porcelain fused to high noble metal", defaultCoverage: 50, frequency },
  { code: "D6240", description: "Bridge pontic — porcelain fused to high noble metal", defaultCoverage: 50, frequency },
  { code: "D5110", description: "Complete denture — maxillary", defaultCoverage: 50, frequency },
  { code: "D5120", description: "Complete denture — mandibular", defaultCoverage: 50, frequency },
  { code: "D6010", description: "Surgical placement of implant body", defaultCoverage: 50, frequency },
  { code: "D6059", description: "Abutment-supported porcelain fused to metal crown", defaultCoverage: 50, frequency },
  { code: "D6056", description: "Prefabricated abutment", defaultCoverage: 50, frequency },
  { code: "D9944", description: "Occlusal guard — hard appliance", defaultCoverage: 50, frequency },
  { code: "D7953", description: "Bone replacement graft for ridge preservation", defaultCoverage: 50, frequency },
];

if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required");

await mongoose.connect(process.env.MONGODB_URI);
const operations = defaults.map((entry) => ({
  updateOne: {
    filter: { code: entry.code },
    update: {
      $set: {
        ...entry,
        stcCode: recommendedStcForCdt(entry.code),
        source: "manual",
        status: "active",
      },
    },
    upsert: true,
  },
}));
const result = await CdtCode.bulkWrite(operations);
console.log(JSON.stringify({
  requested: defaults.length,
  inserted: result.upsertedCount,
  updated: result.modifiedCount,
  matched: result.matchedCount,
  total: await CdtCode.countDocuments(),
}));
await mongoose.disconnect();
