import {
  assertStripeOnboardingReady,
  getClientAppBaseUrl,
  recurringFromPeriod,
} from "./stripeService.js";
import {
  couponFingerprint,
  findValidCoupon,
  normalizeCouponCode,
  stripeCouponFor,
} from "./couponService.js";
import { markCheckoutPaid } from "../client/onboardingService.js";

const checkoutError = (status, code, message) => Object.assign(new Error(message), { status, code });

export async function createOnboardingCheckout({ invitation, client, plan, token, couponCode, forceNewSession = false }) {
  if (["paid", "completed"].includes(invitation.status)) return { paid: true };

  const recurring = recurringFromPeriod(plan.period);
  if (!recurring || !Number.isFinite(Number(plan.price)) || Number(plan.price) <= 0) {
    throw checkoutError(422, "PLAN_NOT_CHECKOUT_READY", "This plan is not configured for Stripe subscription checkout");
  }

  const requestedCouponCode = normalizeCouponCode(couponCode);
  const coupon = await findValidCoupon(requestedCouponCode);
  const requestedCouponFingerprint = coupon ? couponFingerprint(coupon) : "";

  let stripe;
  try {
    ({ stripe } = assertStripeOnboardingReady());
  } catch (error) {
    throw checkoutError(503, error.code || "STRIPE_NOT_CONFIGURED", error.message);
  }

  if (invitation.stripeCheckoutSessionId) {
    try {
      const existing = await stripe.checkout.sessions.retrieve(invitation.stripeCheckoutSessionId);
      if (["paid", "no_payment_required"].includes(existing.payment_status)) {
        await markCheckoutPaid(existing);
        return { paid: true };
      }
      const sameCoupon = normalizeCouponCode(existing.metadata?.couponCode) === requestedCouponCode
        && String(existing.metadata?.couponFingerprint || "") === requestedCouponFingerprint;
      if (!forceNewSession && existing.status === "open" && existing.url && sameCoupon) {
        return { checkoutUrl: existing.url, sessionId: existing.id };
      }
      if (existing.status === "open") await stripe.checkout.sessions.expire(existing.id);
    } catch {
      // An unavailable or expired session is replaced below.
    }
  }

  let stripeCoupon = null;
  if (coupon) {
    try {
      stripeCoupon = await stripeCouponFor(stripe, coupon);
    } catch {
      throw checkoutError(502, "COUPON_STRIPE_SYNC_FAILED", "Coupon could not be applied to Stripe checkout. Please try again.");
    }
  }

  const couponMetadata = coupon ? {
    couponId: String(coupon._id),
    couponCode: coupon.code,
    couponPct: String(coupon.pct),
    couponFingerprint: requestedCouponFingerprint,
  } : {};
  const encodedToken = encodeURIComponent(token);
  const base = getClientAppBaseUrl();
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    client_reference_id: String(client._id),
    customer_email: invitation.email,
    allowed_payment_method_types: ["card"],
    line_items: [{
      quantity: 1,
      price_data: {
        currency: String(plan.currency || "USD").toLowerCase(),
        unit_amount: Math.round(Number(plan.price) * 100),
        recurring,
        product_data: {
          name: `MorlyIQ — ${plan.name}`,
          description: `${client.name} · ${plan.period} subscription`,
        },
      },
    }],
    ...(stripeCoupon ? { discounts: [{ coupon: stripeCoupon.id }] } : {}),
    metadata: { clientId: String(client._id), invitationId: String(invitation._id), ...couponMetadata },
    subscription_data: { metadata: { clientId: String(client._id), invitationId: String(invitation._id), ...couponMetadata } },
    success_url: `${base}/onboarding/${encodedToken}?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/onboarding/${encodedToken}?checkout=cancelled`,
  });

  if (process.env.STRIPE_TEST_MODE_ONLY !== "false" && session.livemode) {
    await stripe.checkout.sessions.expire(session.id).catch(() => {});
    throw checkoutError(503, "STRIPE_TEST_MODE_REQUIRED", "Only Stripe test-mode checkout is allowed in this environment");
  }

  invitation.status = "checkout_open";
  invitation.stripeCheckoutSessionId = session.id;
  invitation.couponId = coupon?._id || null;
  invitation.couponCode = coupon?.code || "";
  invitation.couponPct = Number(coupon?.pct) || 0;
  invitation.couponRedemptionCounted = false;
  await invitation.save();
  client.billing.paymentStatus = "pending";
  client.billing.stripeCheckoutSessionId = session.id;
  await client.save();

  return { checkoutUrl: session.url, sessionId: session.id };
}
