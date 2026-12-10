import bcrypt from "bcryptjs";
import crypto from "crypto";
import { Client } from "../../../models/Client.js";
import { Plan } from "../../../models/admin/Plan.js";
import { ClientUser } from "../../../models/client/ClientUser.js";
import { ClientInvitation } from "../../../models/client/ClientInvitation.js";
import { Clinic } from "../../../models/client/Clinic.js";
import { sendClientOnboardingInvite } from "../../../services/admin/emailService.js";
import { createInvitationToken, invitationExpiry } from "../../../services/client/onboardingService.js";
import {
  assertStripeOnboardingReady,
  getClientAppBaseUrl,
  recurringFromPeriod,
} from "../../../services/billing/stripeService.js";
import { getPlatformSettings } from "../../../services/admin/platformSettingsService.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const onboardingLink = (token) => {
  const base = getClientAppBaseUrl();
  return `${base}/onboarding/${encodeURIComponent(token)}`;
};

const stripeReadinessFailure = (res, error) => res.status(503).json({
  success: false,
  code: error.code || "STRIPE_NOT_CONFIGURED",
  message: error.message,
});

export const getClients = async (req, res) => {
  const [clients, clinicCounts] = await Promise.all([
    Client.find().sort({ createdAt: -1 }).lean(),
    Clinic.aggregate([
      { $group: { _id: "$tenantId", count: { $sum: 1 } } },
    ]),
  ]);
  const countByTenant = new Map(clinicCounts.map((row) => [String(row._id), row.count]));
  const data = clients.map((client) => ({
    ...client,
    clinicCount: countByTenant.get(String(client._id)) || 0,
  }));
  return res.status(200).json({ success: true, count: data.length, data });
};

export const createClient = async (req, res) => {
  if ((await getPlatformSettings()).allowSignups === false) {
    return res.status(403).json({ success: false, code: "SIGNUPS_DISABLED", message: "New client signups are disabled in Platform Settings" });
  }
  const name = String(req.body?.name || "").trim();
  const ownerName = String(req.body?.ownerName || "").trim();
  const email = String(req.body?.email || "").trim().toLowerCase();
  const planId = String(req.body?.planId || "").trim();
  const errors = [];
  if (!name) errors.push({ field: "name", message: "Practice name is required" });
  if (!ownerName) errors.push({ field: "ownerName", message: "Owner name is required" });
  if (!EMAIL_RE.test(email)) errors.push({ field: "email", message: "Enter a valid owner email address" });
  if (!planId) errors.push({ field: "planId", message: "Select a plan" });
  if (errors.length) {
    return res.status(422).json({ success: false, code: "VALIDATION_ERROR", message: "Check the highlighted fields", errors });
  }

  const [plan, existingUser] = await Promise.all([
    Plan.findOne({ key: planId }),
    ClientUser.findOne({ email }).lean(),
  ]);
  if (!plan || plan.status !== "Active") {
    return res.status(422).json({ success: false, code: "PLAN_UNAVAILABLE", message: "Select an active plan" });
  }
  if (!Number.isFinite(Number(plan.price)) || Number(plan.price) <= 0) {
    return res.status(422).json({ success: false, code: "PLAN_PRICE_REQUIRED", message: "The selected plan needs a price greater than $0 before Stripe checkout can be used" });
  }
  if (!recurringFromPeriod(plan.period)) {
    return res.status(422).json({ success: false, code: "PLAN_PERIOD_UNSUPPORTED", message: "Use a Stripe-compatible billing period such as 1 month, 3 months, or 1 year" });
  }
  if (existingUser) {
    return res.status(409).json({ success: false, code: "EMAIL_ALREADY_REGISTERED", message: "This email already belongs to a MorlyIQ client user" });
  }
  try {
    assertStripeOnboardingReady();
  } catch (error) {
    return stripeReadinessFailure(res, error);
  }

  const clinics = Math.max(1, Math.min(Number(req.body.clinics) || 1, 100));
  const entitlements = Object.fromEntries((plan.features || []).map((key) => [key, true]));
  let saved;
  let owner;
  let invitation;
  try {
    saved = await Client.create({
      name,
      ownerName,
      email,
      clinics,
      planId: plan.key,
      status: "invited",
      mrr: Number(plan.price),
      users: 0,
      verifications: 0,
      entitlements,
      billing: { paymentStatus: "pending" },
    });

    const unusablePassword = `${crypto.randomBytes(32).toString("base64url")}aA1!`;
    owner = await ClientUser.create({
      tenantId: saved._id,
      name: ownerName,
      email,
      password: await bcrypt.hash(unusablePassword, 10),
      memberships: [{ clinicId: "*", role: "Owner", active: true }],
      status: "invited",
    });

    const { token, tokenHash } = createInvitationToken();
    invitation = await ClientInvitation.create({
      clientId: saved._id,
      ownerUserId: owner._id,
      email,
      tokenHash,
      expiresAt: invitationExpiry(),
      status: "invited",
    });

    const url = onboardingLink(token);
    const emailResult = await sendClientOnboardingInvite({
      to: email,
      ownerName,
      practiceName: name,
      planName: plan.name,
      onboardingUrl: url,
    });
    if (emailResult.sent) {
      invitation.emailSentAt = new Date();
      await invitation.save();
    }

    return res.status(201).json({
      success: true,
      message: emailResult.sent ? "Client invited by email" : "Client created; invitation email was not sent",
      data: {
        ...saved.toObject(),
        users: 1,
        clinicCount: 0,
        invitation: {
          emailSent: emailResult.sent,
          emailError: emailResult.reason || null,
          onboardingUrl: url,
          expiresAt: invitation.expiresAt,
        },
      },
    });
  } catch (error) {
    if (invitation?._id) await ClientInvitation.deleteOne({ _id: invitation._id }).catch(() => {});
    if (owner?._id) await ClientUser.deleteOne({ _id: owner._id }).catch(() => {});
    if (saved?._id) await Client.deleteOne({ _id: saved._id }).catch(() => {});
    throw error;
  }
};

export const resendClientInvitation = async (req, res) => {
  let clientAppBaseUrl;
  try {
    ({ clientAppBaseUrl } = assertStripeOnboardingReady());
  } catch (error) {
    return stripeReadinessFailure(res, error);
  }

  const client = await Client.findById(req.params.id);
  if (!client) {
    return res.status(404).json({ success: false, code: "CLIENT_NOT_FOUND", message: "Client not found" });
  }
  if (["active", "trial"].includes(client.status)) {
    return res.status(409).json({ success: false, code: "CLIENT_ALREADY_ACTIVE", message: "This client account is already active" });
  }
  if (["suspended", "archived"].includes(client.status)) {
    return res.status(409).json({ success: false, code: "CLIENT_UNAVAILABLE", message: "Reactivate this client before sending an invitation" });
  }

  const [plan, invitation] = await Promise.all([
    Plan.findOne({ key: client.planId }).lean(),
    ClientInvitation.findOne({ clientId: client._id }),
  ]);
  if (!plan || plan.status !== "Active" || !Number.isFinite(Number(plan.price)) || Number(plan.price) <= 0 || !recurringFromPeriod(plan.period)) {
    return res.status(422).json({ success: false, code: "PLAN_NOT_CHECKOUT_READY", message: "Assign an active Stripe-compatible paid plan before sending the invitation" });
  }
  if (!invitation) {
    return res.status(404).json({ success: false, code: "INVITATION_NOT_FOUND", message: "This client has no onboarding invitation" });
  }
  if (invitation.status === "completed") {
    return res.status(409).json({ success: false, code: "INVITATION_COMPLETED", message: "This onboarding invitation has already been completed" });
  }

  const { token, tokenHash } = createInvitationToken();
  invitation.tokenHash = tokenHash;
  invitation.expiresAt = invitationExpiry();
  if (client.billing?.paymentStatus === "paid") {
    invitation.status = "paid";
  } else if (invitation.status === "expired") {
    invitation.status = "invited";
  }
  await invitation.save();

  const url = `${clientAppBaseUrl}/onboarding/${encodeURIComponent(token)}`;
  const emailResult = await sendClientOnboardingInvite({
    to: invitation.email,
    ownerName: client.ownerName,
    practiceName: client.name,
    planName: plan.name,
    onboardingUrl: url,
  });
  if (emailResult.sent) {
    invitation.emailSentAt = new Date();
    await invitation.save();
  }

  return res.status(200).json({
    success: true,
    message: emailResult.sent ? "Client invitation resent by email" : "A new invitation link was created; email delivery failed",
    data: {
      clientId: String(client._id),
      practiceName: client.name,
      email: invitation.email,
      invitation: {
        emailSent: emailResult.sent,
        emailError: emailResult.reason || null,
        onboardingUrl: url,
        expiresAt: invitation.expiresAt,
      },
    },
  });
};

export const updateClient = async (req, res) => {
  if (req.body?.planId !== undefined) {
    return res.status(409).json({
      success: false,
      code: "PLAN_CHANGE_DISABLED",
      message: "A purchased plan cannot be changed from client details because it is linked to the Stripe subscription",
    });
  }

  const allowed = ["name", "clinics", "status", "mrr", "users", "verifications", "entitlements"];
  const changes = Object.fromEntries(
    allowed.filter((key) => req.body?.[key] !== undefined).map((key) => [key, req.body[key]])
  );
  if (changes.name !== undefined) changes.name = String(changes.name).trim();
  if (changes.name === "") {
    return res.status(422).json({ success: false, code: "VALIDATION_ERROR", message: "Client name is required" });
  }
  if (changes.clinics !== undefined) {
    const clinicAllowance = Number(changes.clinics);
    if (!Number.isInteger(clinicAllowance) || clinicAllowance < 1 || clinicAllowance > 100) {
      return res.status(422).json({
        success: false,
        code: "INVALID_CLINIC_ALLOWANCE",
        message: "Clinic allowance must be a whole number between 1 and 100",
      });
    }
    const actualClinicCount = await Clinic.countDocuments({ tenantId: req.params.id });
    if (clinicAllowance < actualClinicCount) {
      return res.status(422).json({
        success: false,
        code: "CLINIC_ALLOWANCE_BELOW_USAGE",
        message: `Clinic allowance cannot be lower than the ${actualClinicCount} existing clinics`,
      });
    }
    changes.clinics = clinicAllowance;
  }
  if (changes.status === "trial") {
    const existing = await Client.findById(req.params.id).select("status trialEndsAt").lean();
    if (existing && (existing.status !== "trial" || !existing.trialEndsAt)) {
      const settings = await getPlatformSettings();
      changes.trialStartedAt = new Date();
      changes.trialEndsAt = new Date(changes.trialStartedAt.getTime() + (settings.trialLengthDays ?? 14) * 86400000);
    }
  }

  const client = await Client.findByIdAndUpdate(req.params.id, changes, {
    new: true,
    runValidators: true,
  });
  if (!client) {
    return res.status(404).json({ success: false, code: "CLIENT_NOT_FOUND", message: "Client not found" });
  }
  const clinicCount = await Clinic.countDocuments({ tenantId: client._id });
  return res.status(200).json({
    success: true,
    message: "Client updated",
    data: { ...client.toObject(), clinicCount },
  });
};
