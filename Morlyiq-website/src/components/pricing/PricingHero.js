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

const usage = (plan) => plan.usageLimit === null || plan.usageLimit === undefined
  ? "Unlimited usage"
  : `${new Intl.NumberFormat("en-US").format(plan.usageLimit)} verifications`;

export default function PricingHero({ plans, loading }) {
  const previewPlans = plans.filter((plan) => plan.price !== null).slice(0, 3);
  return (
    <section className="pricing-hero">
      <span className="pricing-glow pricing-glow-left" />
      <span className="pricing-glow pricing-glow-right" />
      <div className="section-inner pricing-hero-inner">
        <div className="pricing-hero-copy">
          <span className="pricing-label">PLANS &amp; PRICING</span>
          <h1>Choose the plan that fits <span>your practice today.</span></h1>
          <p>
            Start with eligibility, add claims as you grow, or bring the full revenue cycle into one role-aware workspace.
          </p>
          <div className="pricing-actions">
            <a className="button button-primary" href="#plans">Compare plans <LucideIcon name="arrowRight" size={17} /></a>
            <Link className="button button-secondary" href="/book-demo">Book a demo</Link>
          </div>
          <div className="pricing-proof">
            <span><LucideIcon name="check" size={15} /> Clear usage limits</span>
            <span><LucideIcon name="check" size={15} /> Clinic-aware access</span>
            <span><LucideIcon name="check" size={15} /> Guided onboarding</span>
          </div>
        </div>

        <div className="pricing-preview" aria-label="MorlyIQ plan price preview">
          <span className="pricing-preview-orbit"><i className="orbit-moving-dot" /></span>
          <div className="pricing-preview-card">
            <header>
              <div><small>PLAN OVERVIEW</small><b>Find your starting point</b></div>
              <span>USD</span>
            </header>
            <div className="pricing-preview-list">
              {loading && [0, 1, 2].map((item) => <span className="pricing-preview-skeleton" key={item} />)}
              {!loading && previewPlans.map((plan, index) => (
                <article key={plan.key}>
                  <span className={`pricing-preview-icon preview-${index + 1}`}><LucideIcon name={index === 0 ? "shieldCheck" : index === 1 ? "chart" : "billing"} size={18} /></span>
                  <div><b>{plan.name}</b><small>{usage(plan)}</small></div>
                  <strong>{money(plan)}</strong>
                </article>
              ))}
              {!loading && previewPlans.length === 0 && <p className="pricing-preview-empty">Plan details are being updated.</p>}
            </div>
            <footer><span><i /> Live plan catalogue</span><b>{plans.some((plan) => plan.price === null) ? "Custom plan available" : "Plans managed by MorlyIQ"}</b></footer>
          </div>
        </div>
      </div>
    </section>
  );
}
