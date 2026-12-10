import { Coupon } from "../../models/admin/Coupon.js";

export const normalizeCouponCode = (value) => String(value || "").trim().toUpperCase();

export const couponFingerprint = (coupon) => (
  `${Number(coupon?.pct) || 0}:${new Date(coupon?.expiresAt || 0).getTime()}`
);

export function couponValidationError(coupon, now = new Date()) {
  if (!coupon) return { code: "COUPON_INVALID", message: "Coupon code is invalid" };
  if (!coupon.active) return { code: "COUPON_INACTIVE", message: "This coupon is no longer active" };
  if (!(coupon.expiresAt instanceof Date) || Number.isNaN(coupon.expiresAt.getTime()) || coupon.expiresAt <= now) {
    return { code: "COUPON_EXPIRED", message: "This coupon has expired" };
  }
  if (!Number.isFinite(Number(coupon.pct)) || Number(coupon.pct) <= 0 || Number(coupon.pct) > 100) {
    return { code: "COUPON_INVALID", message: "This coupon is not configured correctly" };
  }
  return null;
}

export async function findValidCoupon(code) {
  const normalized = normalizeCouponCode(code);
  if (!normalized) return null;
  const coupon = await Coupon.findOne({ code: normalized });
  const error = couponValidationError(coupon);
  if (error) {
    const exception = new Error(error.message);
    exception.code = error.code;
    exception.status = 422;
    throw exception;
  }
  return coupon;
}

export async function stripeCouponFor(stripe, coupon) {
  if (!coupon) return null;
  const fingerprint = couponFingerprint(coupon);
  if (coupon.stripeCouponId && coupon.stripeFingerprint === fingerprint) {
    try {
      const existing = await stripe.coupons.retrieve(coupon.stripeCouponId);
      if (!existing.deleted && existing.valid) return existing;
    } catch {
      // Recreate a missing or invalid Stripe coupon below.
    }
  }

  const redeemBy = Math.floor(new Date(coupon.expiresAt).getTime() / 1000);
  const fiveYearsFromNow = Math.floor(Date.now() / 1000) + (5 * 365 * 24 * 60 * 60);
  const stripeCoupon = await stripe.coupons.create({
    name: `MorlyIQ ${coupon.code}`,
    percent_off: Number(coupon.pct),
    duration: "once",
    ...(redeemBy <= fiveYearsFromNow ? { redeem_by: redeemBy } : {}),
    metadata: {
      morlyiqCouponId: String(coupon._id),
      code: coupon.code,
    },
  });
  coupon.stripeCouponId = stripeCoupon.id;
  coupon.stripeFingerprint = fingerprint;
  await coupon.save();
  return stripeCoupon;
}
