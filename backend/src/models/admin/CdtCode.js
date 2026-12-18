import mongoose from "mongoose";

const cdtCodeSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: [true, "CDT code is required"],
      unique: true,
      uppercase: true,
      trim: true,
      match: [/^D\d{4}$/, "CDT code must use the format D followed by four digits"],
    },
    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
    },
    defaultCoverage: {
      type: Number,
      required: [true, "Default coverage is required"],
      min: [0, "Default coverage cannot be below 0"],
      max: [100, "Default coverage cannot exceed 100"],
    },
    frequency: {
      type: String,
      default: "—",
      trim: true,
    },
    stcCode: { type: String, default: "", trim: true, match: [/^$|^\d{1,3}$/, "STC must contain 1 to 3 digits"] },
    source: { type: String, enum: ["manual", "imported", "stedi_observed"], default: "manual", index: true },
    status: { type: String, enum: ["active", "pending_review", "inactive"], default: "active", index: true },
    observedCount: { type: Number, default: 0, min: 0 },
    lastObservedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: "cdtcodes" }
);

export const CdtCode = mongoose.model("CdtCode", cdtCodeSchema);
