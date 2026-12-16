import mongoose from "mongoose";

const websiteJobSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    department: { type: String, required: true, trim: true, maxlength: 100 },
    location: { type: String, required: true, trim: true, maxlength: 120 },
    type: { type: String, required: true, trim: true, maxlength: 60 },
    experience: { type: String, required: true, trim: true, maxlength: 80 },
    summary: { type: String, required: true, trim: true, maxlength: 600 },
    responsibilities: [{ type: String, trim: true, maxlength: 300 }],
    requirements: [{ type: String, trim: true, maxlength: 300 }],
    status: { type: String, enum: ["draft", "published", "closed"], default: "draft", index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "AdminUser", default: null },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: "website_jobs" }
);

export const WebsiteJob = mongoose.model("WebsiteJob", websiteJobSchema);
