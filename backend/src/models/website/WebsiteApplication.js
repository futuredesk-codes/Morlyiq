import mongoose from "mongoose";

const websiteApplicationSchema = new mongoose.Schema(
  {
    jobId: { type: mongoose.Schema.Types.ObjectId, ref: "WebsiteJob", default: null, index: true },
    jobTitle: { type: String, required: true, trim: true, maxlength: 140 },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    phone: { type: String, default: "", trim: true, maxlength: 40 },
    location: { type: String, required: true, trim: true, maxlength: 120 },
    experience: { type: String, required: true, trim: true, maxlength: 80 },
    profile: { type: String, default: "", trim: true, maxlength: 500 },
    resumeName: { type: String, default: "", trim: true, maxlength: 255 },
    resume: {
      storedName: { type: String, default: "", select: true },
      originalName: { type: String, default: "", maxlength: 255 },
      mimeType: { type: String, default: "application/pdf" },
      size: { type: Number, default: 0 },
    },
    message: { type: String, default: "", trim: true, maxlength: 3000 },
    status: { type: String, enum: ["new", "reviewing", "shortlisted", "rejected", "hired"], default: "new", index: true },
  },
  { timestamps: true, collection: "website_applications" }
);

export const WebsiteApplication = mongoose.model("WebsiteApplication", websiteApplicationSchema);
