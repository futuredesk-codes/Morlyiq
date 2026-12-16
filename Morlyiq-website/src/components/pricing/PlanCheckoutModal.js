"use client";

import { useEffect, useState } from "react";
import LucideIcon from "@/components/LucideIcon";
import { loadWebsiteSession } from "@/lib/websiteAuth";
import { startPlanCheckout, validatePlanCoupon } from "@/lib/websiteContent";

const initialForm = { practiceName: "", ownerName: "", email: "", clinics: "1", couponCode: "" };

const money = (plan) => new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: plan.currency || "USD",
  maximumFractionDigits: Number(plan.price) % 1 ? 2 : 0,
}).format(plan.price);

export default function PlanCheckoutModal({ plan, onClose }) {
  const [form, setForm] = useState(initialForm);
  const [sessionToken, setSessionToken] = useState("");
  const [showCoupon, setShowCoupon] = useState(false);
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    const session = loadWebsiteSession();
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      if (session?.token) setSessionToken(session.token);
      if (session?.user) {
        setForm((current) => ({ ...current, ownerName: session.user.name || "", email: session.user.email || "" }));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [onClose]);

  const update = (field) => (event) => {
    const value = field === "couponCode" ? event.target.value.toUpperCase() : event.target.value;
    setForm((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: "" }));
    if (field === "couponCode") setAppliedCoupon(null);
  };

  async function applyCoupon() {
    const code = form.couponCode.trim();
    if (!code) {
      setFieldErrors((current) => ({ ...current, couponCode: "Enter a coupon code" }));
      return;
    }
    setCheckingCoupon(true);
    setFieldErrors((current) => ({ ...current, couponCode: "" }));
    try {
      const coupon = await validatePlanCoupon(plan.key, code);
      setAppliedCoupon(coupon);
      setForm((current) => ({ ...current, couponCode: coupon.code }));
    } catch (requestError) {
      setAppliedCoupon(null);
      setFieldErrors((current) => ({
        ...current,
        couponCode: requestError.fields?.couponCode || requestError.message,
      }));
    } finally {
      setCheckingCoupon(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setFieldErrors({});
    try {
      const result = await startPlanCheckout({
        ...form,
        couponCode: appliedCoupon?.code || "",
        planId: plan.key,
      }, sessionToken);
      if (!result.checkoutUrl) throw new Error("Secure checkout could not be opened. Please try again.");
      window.location.assign(result.checkoutUrl);
    } catch (requestError) {
      setError(requestError.message);
      setFieldErrors(requestError.fields || {});
      setSubmitting(false);
    }
  }

  return (
    <div className="career-modal pricing-checkout-modal" onMouseDown={(event) => { if (event.target === event.currentTarget && !submitting) onClose(); }}>
      <div className="career-modal-dialog book-demo-form-card career-apply-card pricing-checkout-card" role="dialog" aria-modal="true" aria-labelledby="pricing-checkout-title">
        <button type="button" className="career-modal-close" aria-label="Close checkout form" onClick={onClose} disabled={submitting}><LucideIcon name="x" size={20} /></button>
        <form onSubmit={submit}>
          <div className="career-modal-head pricing-checkout-head">
            <span className="career-modal-tag"><LucideIcon name="shieldCheck" size={13}/> SECURE SUBSCRIPTION</span>
            <h2 id="pricing-checkout-title">Set up your MorlyIQ plan</h2>
            <p>Confirm your practice details before continuing to secure payment.</p>
          </div>

          <div className="pricing-checkout-plan">
            <span><small>SELECTED PLAN</small><b>{plan.name}</b><em>{plan.features.length} features · {plan.usageLimit == null ? "Unlimited usage" : `${new Intl.NumberFormat("en-US").format(plan.usageLimit)} verifications`}</em></span>
            <strong className={appliedCoupon ? "discounted" : ""}>
              {appliedCoupon && <del>{money(plan)}</del>}
              {appliedCoupon ? new Intl.NumberFormat("en-US", { style: "currency", currency: plan.currency || "USD", maximumFractionDigits: 2 }).format(appliedCoupon.discountedPrice) : money(plan)}
              <small> / {plan.period}</small>
            </strong>
          </div>

          <div className="pricing-checkout-section-head">
            <span>Practice details</span>
            <small>Used to create your Client Panel workspace</small>
          </div>
          <div className="pricing-primary-row">
            <label><span className="field-title">Practice name</span><input type="text" value={form.practiceName} onChange={update("practiceName")} required minLength={2} maxLength={120} autoComplete="organization" placeholder="e.g. Lakeside Dental Studio"/>{fieldErrors.practiceName && <small className="career-file-error">{fieldErrors.practiceName}</small>}</label>
            <label><span className="field-title">Number of clinics</span><input type="number" value={form.clinics} onChange={update("clinics")} required min="1" max="100" step="1" inputMode="numeric"/>{fieldErrors.clinics && <small className="career-file-error">{fieldErrors.clinics}</small>}</label>
          </div>
          <div className="form-two">
            <label><span className="field-title">Owner name</span><input type="text" value={form.ownerName} onChange={update("ownerName")} required minLength={2} maxLength={80} autoComplete="name" placeholder="e.g. Dr. Emily Zhang"/>{fieldErrors.ownerName && <small className="career-file-error">{fieldErrors.ownerName}</small>}</label>
            <label><span className="field-title">Owner email</span><input type="email" value={form.email} onChange={update("email")} required autoComplete="email" placeholder="owner@practice.com"/>{fieldErrors.email && <small className="career-file-error">{fieldErrors.email}</small>}</label>
          </div>
          <div className={`pricing-coupon-disclosure${showCoupon ? " open" : ""}`}>
            <button type="button" className="pricing-coupon-toggle" onClick={() => setShowCoupon((visible) => !visible)} aria-expanded={showCoupon}>
              <span><LucideIcon name="tag" size={16}/> {showCoupon ? "Coupon code" : "Add a coupon code"}</span>
              <LucideIcon name="chevronDown" size={17}/>
            </button>
            {showCoupon && <div className="pricing-coupon-body">
              <div className="pricing-coupon-entry">
                <label><span className="sr-only">Coupon code</span><input type="text" value={form.couponCode} onChange={update("couponCode")} maxLength={40} autoCapitalize="characters" placeholder="Enter coupon code" autoFocus disabled={checkingCoupon}/></label>
                <button type="button" className="pricing-coupon-apply" onClick={applyCoupon} disabled={checkingCoupon || Boolean(appliedCoupon)}>{checkingCoupon ? "Checking..." : appliedCoupon ? "Applied" : "Apply"}</button>
              </div>
              {fieldErrors.couponCode && <small className="pricing-coupon-message error" role="alert">{fieldErrors.couponCode}</small>}
              {appliedCoupon && <small className="pricing-coupon-message success"><LucideIcon name="check" size={13}/> {appliedCoupon.code} applied · {appliedCoupon.pct}% off the first invoice</small>}
            </div>}
          </div>

          {error && <p className="pricing-checkout-error" role="alert">{error}</p>}
          <button className="demo-submit pricing-checkout-submit" type="submit" disabled={submitting}>
            {submitting ? "Preparing secure payment..." : <>Continue to secure payment <LucideIcon name="arrowRight" size={18}/></>}
          </button>
          <div className="pricing-payment-trust">
            <span><LucideIcon name="lock" size={14}/> Encrypted payment</span>
            <span><LucideIcon name="shieldCheck" size={14}/> Secure subscription</span>
            <span><LucideIcon name="check" size={14}/> Clear billing terms</span>
          </div>
          <p className="form-privacy">After payment, you&apos;ll create your secure Client Panel password.</p>
        </form>
      </div>
    </div>
  );
}
