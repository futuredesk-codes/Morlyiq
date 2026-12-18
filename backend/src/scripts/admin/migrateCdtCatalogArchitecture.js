import "dotenv/config";
import mongoose from "mongoose";
import { CdtCode } from "../../models/admin/CdtCode.js";
import { recommendedStcForCdt } from "../../services/cdt/cdtCatalogService.js";

if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required");

await mongoose.connect(process.env.MONGODB_URI);
const codes = await CdtCode.find().select("_id code stcCode source status").lean();
const operations = codes.map((entry) => ({
  updateOne: {
    filter: { _id: entry._id },
    update: {
      $set: {
        stcCode: entry.stcCode || recommendedStcForCdt(entry.code),
        source: entry.source || "manual",
        status: entry.status || "active",
      },
    },
  },
}));
const result = operations.length ? await CdtCode.bulkWrite(operations) : null;
console.log(JSON.stringify({
  scanned: codes.length,
  matched: result?.matchedCount || 0,
  updated: result?.modifiedCount || 0,
}));
await mongoose.disconnect();
