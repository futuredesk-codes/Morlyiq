import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const websiteUserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    password: { type: String, required: true, select: false },
    status: { type: String, enum: ["active", "deactivated"], default: "active" },
    passwordChangedAt: { type: Date, default: null },
    passwordReset: {
      hash: { type: String, default: null, select: false },
      expiresAt: { type: Date, default: null, select: false },
      sentAt: { type: Date, default: null, select: false },
    },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true, collection: "website_users" }
);

websiteUserSchema.pre("save", async function hashPassword() {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, 12);
});

websiteUserSchema.methods.matchesPassword = function matchesPassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

export const WebsiteUser = mongoose.model("WebsiteUser", websiteUserSchema);
