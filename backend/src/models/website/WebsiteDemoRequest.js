import mongoose from "mongoose";

const websiteDemoRequestSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    practice: { type: String, required: true, trim: true, maxlength: 160 },
    phone: { type: String, default: "", trim: true, maxlength: 40 },
    clinics: { type: String, required: true, trim: true, maxlength: 30 },
    role: { type: String, required: true, trim: true, maxlength: 80 },
    message: { type: String, default: "", trim: true, maxlength: 2000 },
    status: { type: String, enum: ["new", "contacted", "scheduled", "closed"], default: "new", index: true },
    source: { type: String, default: "website" },
    schedule: {
      _id: false,
      contactAt: { type: Date, default: null },
      durationMinutes: { type: Number, default: 30, min: 15, max: 90 },
      timeZone: { type: String, default: "UTC", trim: true, maxlength: 80 },
      note: { type: String, default: "", trim: true, maxlength: 1000 },
      invitedAt: { type: Date, default: null },
      invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: "AdminUser", default: null },
      emailStatus: { type: String, enum: ["sent", "failed"], default: null },
      lastEmailError: { type: String, default: "", maxlength: 300 },
    },
  },
  { timestamps: true, collection: "website_demo_requests" }
);

export const WebsiteDemoRequest = mongoose.model("WebsiteDemoRequest", websiteDemoRequestSchema);
