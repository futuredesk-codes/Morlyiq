import mongoose from "mongoose";

const websiteSessionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "WebsiteUser", required: true, index: true },
    userAgent: { type: String, default: "" },
    ip: { type: String, default: "" },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: "website_sessions" }
);

websiteSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const WebsiteSession = mongoose.model("WebsiteSession", websiteSessionSchema);
