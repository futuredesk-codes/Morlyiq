import fs from "fs";
import mongoose from "mongoose";
import { Feature } from "../../models/admin/Feature.js";
import { Plan } from "../../models/admin/Plan.js";
import { ClientUser } from "../../models/client/ClientUser.js";
import { WebsiteApplication } from "../../models/website/WebsiteApplication.js";
import { WebsiteDemoRequest } from "../../models/website/WebsiteDemoRequest.js";
import { WebsiteJob } from "../../models/website/WebsiteJob.js";
import { created, fail, invalid, ok } from "../../utils/client/apiResponse.js";
import { getPlatformSettings } from "../../services/admin/platformSettingsService.js";
import { recurringFromPeriod } from "../../services/billing/stripeService.js";
import { createOnboardingCheckout } from "../../services/billing/onboardingCheckoutService.js";
import { findValidCoupon, normalizeCouponCode } from "../../services/billing/couponService.js";
import { notifyAdminSafely } from "../../services/admin/notificationService.js";
import {
  provisionClientOnboarding,
  removeProvisionedClient,
  resumeClientOnboarding,
} from "../../services/client/clientProvisioningService.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const clean = (value) => String(value || "").trim();
const emailOf = (value) => clean(value).toLowerCase();
const lines = (value) => (Array.isArray(value) ? value : [])
  .map(clean)
  .filter(Boolean)
  .slice(0, 20);

const publicJob = (job) => ({
  id: String(job._id || job.id),
  title: job.title,
  department: job.department,
  location: job.location,
  type: job.type,
  experience: job.experience,
  summary: job.summary,
  responsibilities: job.responsibilities,
  requirements: job.requirements,
  postedAt: job.publishedAt || job.createdAt,
});

const publicPlan = (plan, featureMap) => ({
  key: plan.key,
  name: plan.name,
  price: plan.price,
  currency: plan.currency,
  period: plan.period,
  usageLimit: plan.usageLimit,
  features: (plan.features || [])
    .map((key) => featureMap.get(key))
    .filter(Boolean),
});

export const submitDemoRequest = async (req, res) => {
  const body = {
    name: clean(req.body.name),
    email: emailOf(req.body.email),
    practice: clean(req.body.practice),
    phone: clean(req.body.phone),
    clinics: clean(req.body.clinics),
    role: clean(req.body.role),
    message: clean(req.body.message),
  };
  const errors = [];
  if (body.name.length < 2) errors.push({ field: "name", message: "Enter your full name" });
  if (!EMAIL_RE.test(body.email)) errors.push({ field: "email", message: "Enter a valid work email" });
  if (!body.practice) errors.push({ field: "practice", message: "Enter your practice name" });
  if (!body.clinics) errors.push({ field: "clinics", message: "Choose the number of clinics" });
  if (!body.role) errors.push({ field: "role", message: "Choose your role" });
  if (errors.length) return invalid(res, errors);
  const request = await WebsiteDemoRequest.create(body);
  await notifyAdminSafely({
    category: "lead",
    type: "info",
    title: "New website demo request",
    message: `${request.practice} — ${request.name} (${request.email}) requested a demo for ${request.clinics}.`,
    actionUrl: "/website?tab=demos",
    audienceRoles: ["Super Admin"],
    sourceType: "website_demo_request",
    sourceId: String(request._id),
    dedupeKey: `website-demo-request:${request._id}:created`,
  });
  return created(res, "Demo request received", { id: request.id });
};

export const listPublishedJobs = async (_req, res) => {
  const jobs = await WebsiteJob.find({ status: "published" }).sort({ publishedAt: -1, createdAt: -1 }).lean();
  return ok(res, "Published website jobs", { jobs: jobs.map(publicJob) });
};

export const listPublicPlans = async (_req, res) => {
  const [plans, features] = await Promise.all([
    Plan.find({ status: "Active" }).sort({ createdAt: 1 }).lean(),
    Feature.find({ status: "active" })
      .select("key name description sortOrder")
      .sort({ sortOrder: 1, createdAt: 1 })
      .lean(),
  ]);
  const featureMap = new Map(features.map((feature) => [feature.key, {
    key: feature.key,
    name: feature.name,
    description: feature.description,
  }]));
  return ok(res, "Active website plans", { plans: plans.map((plan) => publicPlan(plan, featureMap)) });
};

export const validateWebsitePlanCoupon = async (req, res) => {
  const code = normalizeCouponCode(req.body?.code);
  const planId = clean(req.body?.planId);
  const errors = [];
  if (!code) errors.push({ field: "couponCode", message: "Enter a coupon code" });
  if (!planId) errors.push({ field: "planId", message: "Choose a plan" });
  if (errors.length) return invalid(res, errors);

  const plan = await Plan.findOne({ key: planId, status: "Active" }).lean();
  if (!plan) return fail(res, 422, "The selected plan is no longer available", { code: "PLAN_UNAVAILABLE" });

  let coupon;
  try {
    coupon = await findValidCoupon(code);
  } catch (error) {
    return fail(res, error.status || 422, error.message, { code: error.code || "COUPON_INVALID" });
  }

  const originalPrice = Number(plan.price) || 0;
  const discountedPrice = Math.max(0, originalPrice * (1 - Number(coupon.pct) / 100));
  return ok(res, "Coupon applied", {
    code: coupon.code,
    pct: Number(coupon.pct),
    originalPrice,
    discountedPrice: Number(discountedPrice.toFixed(2)),
    duration: "first_invoice",
  });
};

export const createWebsitePlanCheckout = async (req, res) => {
  if ((await getPlatformSettings()).allowSignups === false) {
    return fail(res, 403, "New client signups are currently unavailable", { code: "SIGNUPS_DISABLED" });
  }

  const body = {
    practiceName: clean(req.body.practiceName),
    ownerName: clean(req.body.ownerName),
    email: emailOf(req.body.email),
    planId: clean(req.body.planId),
    couponCode: clean(req.body.couponCode),
    clinics: Number(req.body.clinics),
  };
  const errors = [];
  if (body.practiceName.length < 2 || body.practiceName.length > 120) {
    errors.push({ field: "practiceName", message: "Enter a valid practice name" });
  }
  if (body.ownerName.length < 2 || body.ownerName.length > 80) {
    errors.push({ field: "ownerName", message: "Enter the owner name" });
  }
  if (!EMAIL_RE.test(body.email)) errors.push({ field: "email", message: "Enter a valid email address" });
  if (!body.planId) errors.push({ field: "planId", message: "Choose a plan" });
  if (!Number.isInteger(body.clinics) || body.clinics < 1 || body.clinics > 100) {
    errors.push({ field: "clinics", message: "Number of clinics must be between 1 and 100" });
  }
  if (errors.length) return invalid(res, errors);

  const [plan, existingClientUser] = await Promise.all([
    Plan.findOne({ key: body.planId }),
    ClientUser.findOne({ email: body.email }),
  ]);
  if (!plan || plan.status !== "Active") {
    return fail(res, 422, "The selected plan is no longer available", { code: "PLAN_UNAVAILABLE" });
  }
  if (!Number.isFinite(Number(plan.price)) || Number(plan.price) <= 0 || !recurringFromPeriod(plan.period)) {
    return fail(res, 422, "This plan is not available for online checkout", { code: "PLAN_NOT_CHECKOUT_READY" });
  }
  let provisioned;
  let resumed = false;
  try {
    if (existingClientUser) {
      provisioned = await resumeClientOnboarding({
        owner: existingClientUser,
        name: body.practiceName,
        ownerName: body.ownerName,
        email: body.email,
        clinics: body.clinics,
        plan,
      });
      resumed = true;
    } else {
      provisioned = await provisionClientOnboarding({
        name: body.practiceName,
        ownerName: body.ownerName,
        email: body.email,
        clinics: body.clinics,
        plan,
      });
    }
  } catch (error) {
    if (error?.code === 11000) {
      return fail(res, 409, "This email already belongs to a MorlyIQ Client Panel account", { code: "EMAIL_ALREADY_REGISTERED" });
    }
    if (error?.status) {
      return fail(res, error.status, error.message, { code: error.code || "CLIENT_ACCOUNT_UNAVAILABLE" });
    }
    throw error;
  }

  let checkout;
  try {
    checkout = await createOnboardingCheckout({
      invitation: provisioned.invitation,
      client: provisioned.client,
      plan,
      token: provisioned.token,
      couponCode: body.couponCode,
      forceNewSession: resumed,
    });
  } catch (error) {
    if (!resumed) await removeProvisionedClient(provisioned);
    return fail(res, error.status || 500, error.message || "Checkout could not be started", {
      code: error.code || "CHECKOUT_FAILED",
    });
  }

  return created(res, "Secure checkout is ready", {
    checkoutUrl: checkout.checkoutUrl || provisioned.onboardingUrl,
    sessionId: checkout.sessionId,
    onboardingUrl: provisioned.onboardingUrl,
    paid: Boolean(checkout.paid),
    resumed,
  });
};

export const submitApplication = async (req, res) => {
  const jobId = clean(req.body.jobId);
  const body = {
    jobId: mongoose.isValidObjectId(jobId) ? jobId : null,
    jobTitle: clean(req.body.jobTitle) || "General application",
    name: clean(req.body.name),
    email: emailOf(req.body.email),
    phone: clean(req.body.phone),
    location: clean(req.body.location),
    experience: clean(req.body.experience),
    profile: clean(req.body.profile),
    resumeName: clean(req.file?.originalname),
    resume: {
      storedName: clean(req.file?.filename),
      originalName: clean(req.file?.originalname),
      mimeType: clean(req.file?.mimetype) || "application/pdf",
      size: Number(req.file?.size || 0),
    },
    message: clean(req.body.message),
  };
  const errors = [];
  if (body.name.length < 2) errors.push({ field: "name", message: "Enter your full name" });
  if (!EMAIL_RE.test(body.email)) errors.push({ field: "email", message: "Enter a valid email" });
  if (!body.location) errors.push({ field: "location", message: "Enter your location" });
  if (!body.experience) errors.push({ field: "experience", message: "Choose your experience" });
  if (!body.resumeName) errors.push({ field: "resume", message: "Choose your resume" });
  if (errors.length) {
    if (req.file?.path) fs.promises.unlink(req.file.path).catch(() => {});
    return invalid(res, errors);
  }

  if (body.jobId) {
    const job = await WebsiteJob.findOne({ _id: body.jobId, status: "published" });
    if (job) body.jobTitle = job.title;
    else body.jobId = null;
  }
  try {
    const application = await WebsiteApplication.create(body);
    return created(res, "Application received", { id: application.id });
  } catch (error) {
    if (req.file?.path) fs.promises.unlink(req.file.path).catch(() => {});
    throw error;
  }
};

export const normalizeJobLines = lines;
