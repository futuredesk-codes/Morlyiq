import crypto from "crypto";
import { Client } from "../../models/Client.js";
import { ClientInvitation } from "../../models/client/ClientInvitation.js";
import { Coupon } from "../../models/admin/Coupon.js";
import { getStripe, stripeId } from "../billing/stripeService.js";
import { Plan } from "../../models/admin/Plan.js";
import { sendClientPurchaseConfirmation } from "../admin/emailService.js";

export const INVITATION_DAYS = 7;

export const hashInvitationToken = (token) =>
  crypto.createHash("sha256").update(String(token || "")).digest("hex");

export function createInvitationToken() {
  const token = crypto.randomBytes(32).toString("base64url");
  return { token, tokenHash: hashInvitationToken(token) };
}

export const invitationExpiry = () => new Date(Date.now() + INVITATION_DAYS * 24 * 60 * 60 * 1000);

export async function invitationFromToken(token, { allowExpiredPaid = true } = {}) {
  const tokenHash = hashInvitationToken(token);
  const invitation = await ClientInvitation.findOne({ tokenHash }).select("+tokenHash");
  if (!invitation) return null;

  if (invitation.expiresAt <= new Date() && !(allowExpiredPaid && invitation.status === "paid")) {
    if (invitation.status !== "completed") {
      invitation.status = "expired";
      await invitation.save();
    }
    return null;
  }
  return invitation;
}

const paidAtFromInvoice = (invoice) => {
  const seconds = Number(invoice?.status_transitions?.paid_at);
  return Number.isFinite(seconds) && seconds > 0 ? new Date(seconds * 1000) : new Date();
};

const metadataFromInvoice = (invoice) => ({
  ...(invoice?.subscription_details?.metadata || {}),
  ...(invoice?.parent?.subscription_details?.metadata || {}),
  ...(invoice?.metadata || {}),
});

async function persistPaidOnboarding(invitation, {
  checkoutSessionId = invitation.stripeCheckoutSessionId,
  customerId = invitation.stripeCustomerId,
  subscriptionId = invitation.stripeSubscriptionId,
  paidAt = invitation.paidAt || new Date(),
} = {}) {
  invitation.status = invitation.status === "completed" ? "completed" : "paid";
  invitation.stripeCheckoutSessionId = checkoutSessionId || invitation.stripeCheckoutSessionId;
  invitation.stripeCustomerId = customerId || invitation.stripeCustomerId;
  invitation.stripeSubscriptionId = subscriptionId || invitation.stripeSubscriptionId;
  invitation.paidAt = invitation.paidAt || paidAt;
  // Keep the password-setup link usable after a late webhook or manual Stripe sync.
  if (invitation.status !== "completed" && invitation.expiresAt < new Date(Date.now() + 24 * 60 * 60 * 1000)) {
    invitation.expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  }
  await invitation.save();

  const redemption = await ClientInvitation.findOneAndUpdate(
    { _id: invitation._id, couponId: { $ne: null }, couponRedemptionCounted: false },
    { $set: { couponRedemptionCounted: true } },
    { returnDocument: "before" }
  ).select("couponId").lean();
  if (redemption?.couponId) {
    await Coupon.updateOne({ _id: redemption.couponId }, { $inc: { redemptions: 1 } });
  }

  await Client.updateOne(
    { _id: invitation.clientId },
    {
      $set: {
        "billing.paymentStatus": "paid",
        "billing.stripeCheckoutSessionId": invitation.stripeCheckoutSessionId,
        "billing.stripeCustomerId": invitation.stripeCustomerId,
        "billing.stripeSubscriptionId": invitation.stripeSubscriptionId,
        "billing.paidAt": invitation.paidAt,
      },
    }
  );
  return invitation;
}

export async function markCheckoutPaid(session) {
  if (!session || !["paid", "no_payment_required"].includes(session.payment_status)) return null;

  const invitation = await ClientInvitation.findOne({
    $or: [
      { stripeCheckoutSessionId: session.id },
      ...(session.metadata?.invitationId ? [{ _id: session.metadata.invitationId }] : []),
    ],
  });
  if (!invitation) return null;

  await persistPaidOnboarding(invitation, {
    checkoutSessionId: session.id,
    customerId: stripeId(session.customer),
    subscriptionId: stripeId(session.subscription),
  });
  await sendPurchaseConfirmationOnce(invitation, session);
  return invitation;
}

export async function markInvoicePaid(invoice) {
  if (!invoice || !(invoice.status === "paid" || invoice.paid === true)) return null;

  const metadata = metadataFromInvoice(invoice);
  const customerId = stripeId(invoice.customer);
  const subscriptionId = stripeId(
    invoice.subscription
    || invoice.parent?.subscription_details?.subscription
    || invoice.subscription_details?.subscription
  );
  const matches = [
    ...(metadata.invitationId ? [{ _id: metadata.invitationId }] : []),
    ...(metadata.clientId ? [{ clientId: metadata.clientId }] : []),
    ...(subscriptionId ? [{ stripeSubscriptionId: subscriptionId }] : []),
    ...(customerId ? [{ stripeCustomerId: customerId }] : []),
  ];
  if (!matches.length) return null;

  const invitation = await ClientInvitation.findOne({ $or: matches });
  if (!invitation) return null;
  return persistPaidOnboarding(invitation, {
    customerId,
    subscriptionId,
    paidAt: paidAtFromInvoice(invoice),
  });
}

export async function reconcileCheckoutPayment(invitation, { throwOnError = false } = {}) {
  if (!invitation || ["paid", "completed"].includes(invitation.status) || !invitation.stripeCheckoutSessionId) {
    return invitation;
  }
  try {
    const session = await getStripe().checkout.sessions.retrieve(invitation.stripeCheckoutSessionId);
    if (!["paid", "no_payment_required"].includes(session.payment_status)) return invitation;
    return await markCheckoutPaid(session) || invitation;
  } catch (error) {
    if (throwOnError) throw error;
    // The normal success callback and signed webhook remain available if Stripe is temporarily unreachable.
    return invitation;
  }
}

async function sendPurchaseConfirmationOnce(invitation, session = null) {
  const staleBefore = new Date(Date.now() - 10 * 60 * 1000);
  const claimed = await ClientInvitation.findOneAndUpdate(
    {
      _id: invitation._id,
      purchaseConfirmationSentAt: null,
      $or: [
        { purchaseConfirmationSendingAt: null },
        { purchaseConfirmationSendingAt: { $lt: staleBefore } },
      ],
    },
    { $set: { purchaseConfirmationSendingAt: new Date() } },
    { new: true }
  );
  if (!claimed) return;

  const client = await Client.findById(claimed.clientId).lean();
  const plan = client ? await Plan.findOne({ key: client.planId }).lean() : null;
  if (!client || !plan) {
    await ClientInvitation.updateOne({ _id: claimed._id }, { $set: { purchaseConfirmationSendingAt: null } });
    return;
  }
  const onboardingUrl = String(session?.success_url || "")
    .replace("{CHECKOUT_SESSION_ID}", encodeURIComponent(String(session?.id || "")));
  const result = await sendClientPurchaseConfirmation({
    to: claimed.email,
    ownerName: client.ownerName,
    practiceName: client.name,
    planName: plan.name,
    price: plan.price,
    currency: plan.currency,
    period: plan.period,
    onboardingUrl,
  });
  await ClientInvitation.updateOne(
    { _id: claimed._id },
    result.sent
      ? { $set: { purchaseConfirmationSentAt: new Date(), purchaseConfirmationSendingAt: null } }
      : { $set: { purchaseConfirmationSendingAt: null } }
  );
}
