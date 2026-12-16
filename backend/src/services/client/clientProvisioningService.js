import bcrypt from "bcryptjs";
import crypto from "crypto";
import { Client } from "../../models/Client.js";
import { ClientUser } from "../../models/client/ClientUser.js";
import { ClientInvitation } from "../../models/client/ClientInvitation.js";
import { sendClientOnboardingInvite } from "../admin/emailService.js";
import { getClientAppBaseUrl } from "../billing/stripeService.js";
import {
  createInvitationToken,
  invitationExpiry,
  reconcileCheckoutPayment,
} from "./onboardingService.js";

export const onboardingLinkFor = (token) =>
  `${getClientAppBaseUrl()}/onboarding/${encodeURIComponent(token)}`;

export async function provisionClientOnboarding({ name, ownerName, email, clinics, plan }) {
  const entitlements = Object.fromEntries((plan.features || []).map((key) => [key, true]));
  let client;
  let owner;
  let invitation;
  try {
    client = await Client.create({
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
      tenantId: client._id,
      name: ownerName,
      email,
      password: await bcrypt.hash(unusablePassword, 10),
      memberships: [{ clinicId: "*", role: "Owner", active: true }],
      status: "invited",
    });

    const { token, tokenHash } = createInvitationToken();
    invitation = await ClientInvitation.create({
      clientId: client._id,
      ownerUserId: owner._id,
      email,
      tokenHash,
      expiresAt: invitationExpiry(),
      status: "invited",
    });

    return {
      client,
      owner,
      invitation,
      token,
      onboardingUrl: onboardingLinkFor(token),
    };
  } catch (error) {
    if (invitation?._id) await ClientInvitation.deleteOne({ _id: invitation._id }).catch(() => {});
    if (owner?._id) await ClientUser.deleteOne({ _id: owner._id }).catch(() => {});
    if (client?._id) await Client.deleteOne({ _id: client._id }).catch(() => {});
    throw error;
  }
}

export async function resumeClientOnboarding({ owner, name, ownerName, email, clinics, plan }) {
  const client = await Client.findById(owner.tenantId);
  if (!client) {
    throw Object.assign(new Error("The existing Client Panel account could not be resumed"), {
      code: "CLIENT_ACCOUNT_UNAVAILABLE",
      status: 409,
    });
  }

  let invitation = await ClientInvitation.findOne({ clientId: client._id });
  if (invitation?.stripeCheckoutSessionId && !["paid", "completed"].includes(invitation.status)) {
    try {
      invitation = await reconcileCheckoutPayment(invitation, { throwOnError: true });
    } catch {
      throw Object.assign(new Error("Payment status could not be verified. Please retry in a moment."), {
        code: "PAYMENT_STATUS_UNAVAILABLE",
        status: 503,
      });
    }
  }
  const accountIsActive = owner.status !== "invited"
    || ["paid", "completed"].includes(invitation?.status)
    || client.billing?.paymentStatus === "paid";
  if (accountIsActive) {
    throw Object.assign(new Error("This email already belongs to a MorlyIQ Client Panel account"), {
      code: "EMAIL_ALREADY_REGISTERED",
      status: 409,
    });
  }

  const entitlements = Object.fromEntries((plan.features || []).map((key) => [key, true]));
  client.name = name;
  client.ownerName = ownerName;
  client.email = email;
  client.clinics = clinics;
  client.planId = plan.key;
  client.status = "invited";
  client.mrr = Number(plan.price);
  client.entitlements = entitlements;
  client.billing.paymentStatus = "pending";
  await client.save();

  owner.name = ownerName;
  owner.email = email;
  owner.status = "invited";
  await owner.save();

  const { token, tokenHash } = createInvitationToken();
  if (!invitation) {
    invitation = await ClientInvitation.create({
      clientId: client._id,
      ownerUserId: owner._id,
      email,
      tokenHash,
      expiresAt: invitationExpiry(),
      status: "invited",
    });
  } else {
    invitation.email = email;
    invitation.ownerUserId = owner._id;
    invitation.tokenHash = tokenHash;
    invitation.expiresAt = invitationExpiry();
    invitation.status = "invited";
    await invitation.save();
  }

  return {
    client,
    owner,
    invitation,
    token,
    onboardingUrl: onboardingLinkFor(token),
    resumed: true,
  };
}

export async function sendProvisionedClientInvite({ invitation, ownerName, practiceName, planName, onboardingUrl }) {
  const emailResult = await sendClientOnboardingInvite({
    to: invitation.email,
    ownerName,
    practiceName,
    planName,
    onboardingUrl,
  });
  if (emailResult.sent) {
    invitation.emailSentAt = new Date();
    await invitation.save();
  }
  return emailResult;
}

export async function removeProvisionedClient({ client, owner, invitation }) {
  if (invitation?._id) await ClientInvitation.deleteOne({ _id: invitation._id }).catch(() => {});
  if (owner?._id) await ClientUser.deleteOne({ _id: owner._id }).catch(() => {});
  if (client?._id) await Client.deleteOne({ _id: client._id }).catch(() => {});
}
