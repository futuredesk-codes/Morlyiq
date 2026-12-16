import Link from "next/link";
import LucideIcon from "@/components/LucideIcon";

const money = (plan) => {
  if (plan.price === null || plan.price === undefined) return "Custom";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: plan.currency || "USD",
    maximumFractionDigits: Number(plan.price) % 1 ? 2 : 0,
  }).format(plan.price);
};

const iconFor = (plan) => {
  const keys = new Set((plan.features || []).map((feature) => feature.key));
  if (plan.price === null) return "building";
  if (keys.has("era") || keys.has("acknowledgments")) return "billing";
  if (keys.has("claims") || keys.has("claim_status")) return "chart";
  return "shieldCheck";
};

const descriptionFor = (plan) => {
  const features = plan.features || [];
  if (features.length === 1 && features[0].description) return features[0].description;
  if (features.length) {
    const visible = features.slice(0, 3).map((feature) => feature.name);
    const names = new Intl.ListFormat("en-US", { style: "long", type: "conjunction" }).format(visible);
    const remaining = features.length - visible.length;
    return `Includes ${names}${remaining > 0 ? `, plus ${remaining} more ${remaining === 1 ? "capability" : "capabilities"}` : ""}.`;
  }
  return "A MorlyIQ plan configured for your practice workflow.";
};

function PricingCardSkeleton() {
  return (
    <article className="pricing-card pricing-card-skeleton" aria-hidden="true">
      <span className="pricing-skeleton pricing-skeleton-icon" />
      <span className="pricing-skeleton pricing-skeleton-title" />
      <span className="pricing-skeleton pricing-skeleton-copy" />
      <span className="pricing-skeleton pricing-skeleton-price" />
      <span className="pricing-skeleton pricing-skeleton-block" />
      <span className="pricing-skeleton pricing-skeleton-button" />
    </article>
  );
}

export default function PricingPlansSection({ plans, loading, error, onRetry, onChoose }) {
  return (
    <section className="pricing-plans-section" id="plans">
      <div className="section-inner">
        <div className="pricing-section-heading">
          <div>
            <span className="kicker">FLEXIBLE PLANS</span>
            <h2>A clear path from first check to full revenue cycle.</h2>
          </div>
          <p>Prices and limits are shown in USD. Plan availability is confirmed during onboarding.</p>
        </div>

        <div className="pricing-grid">
          {loading && [0, 1, 2].map((item) => <PricingCardSkeleton key={item} />)}
          {!loading && error && (
            <div className="pricing-state" role="alert">
              <LucideIcon name="lifeBuoy" size={24} />
              <h3>Plans could not be loaded</h3>
              <p>{error}</p>
              <button type="button" onClick={onRetry}>Try again</button>
            </div>
          )}
          {!loading && !error && plans.length === 0 && (
            <div className="pricing-state">
              <LucideIcon name="clock" size={24} />
              <h3>Plans are being updated</h3>
              <p>Please contact our team for current plan options.</p>
              <Link href="/book-demo">Book a demo</Link>
            </div>
          )}
          {!loading && !error && plans.map((plan) => {
            const custom = plan.price === null || plan.price === undefined;
            return (
            <article className={`pricing-card${custom ? " dark" : ""}`} key={plan.key}>
              <div className="pricing-card-top">
                <span className="pricing-plan-icon"><LucideIcon name={iconFor(plan)} size={24} /></span>
                <span className="pricing-plan-label">{custom ? "Tailored for your organization" : "Active MorlyIQ plan"}</span>
              </div>
              <h3>{plan.name}</h3>
              <p className="pricing-description">{descriptionFor(plan)}</p>
              <div className="pricing-price">
                <strong>{money(plan)}</strong>
                <span>for {plan.period}</span>
              </div>
              <div className="pricing-usage">
                <span><small>USAGE LIMIT</small><b>{plan.usageLimit === null || plan.usageLimit === undefined ? "Unlimited" : `${new Intl.NumberFormat("en-US").format(plan.usageLimit)} verifications`}</b></span>
                <span><small>FEATURES</small><b>{plan.features.length} included</b></span>
              </div>
              <ul>
                {plan.features.map((feature) => (
                  <li key={feature.key}><i><LucideIcon name="check" size={14} /></i><span>{feature.name}</span></li>
                ))}
              </ul>
              {custom
                ? <Link className="pricing-card-cta" href={`/book-demo?plan=${encodeURIComponent(plan.key)}`}>Talk to our team <LucideIcon name="arrowRight" size={17} /></Link>
                : <button className="pricing-card-cta" type="button" onClick={() => onChoose(plan)}>Choose {plan.name} <LucideIcon name="arrowRight" size={17} /></button>}
            </article>
            );
          })}
        </div>

        <p className="pricing-note">
          Usage means completed eligibility verifications during the displayed plan period. Final scope, billing and activation details are confirmed before payment.
        </p>
      </div>
    </section>
  );
}
