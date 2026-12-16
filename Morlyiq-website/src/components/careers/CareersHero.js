import Image from "next/image";
import LucideIcon from "@/components/LucideIcon";

const departmentIcons = {
  Engineering: "dashboard",
  "Product & Design": "eye",
  "Customer Success": "lifeBuoy",
  "Sales & Marketing": "chart",
};

export default function CareersHero({ jobs, loading }) {
  const teams = [...new Set(jobs.map((job) => job.department))]
    .map((name) => [name, jobs.filter((job) => job.department === name).length])
    .slice(0, 4);

  return (
    <section className="careers-hero">
      <span className="careers-glow careers-glow-left" />
      <span className="careers-glow careers-glow-right" />
      <div className="section-inner careers-hero-inner">
        <div className="careers-hero-copy">
          <span className="careers-label">CAREERS</span>
          <h1>Help build the future of <span>dental revenue.</span></h1>
          <p>
            Join a small, focused team making dental insurance verification, claims and remittances
            clearer for practices with one clinic or many.
          </p>
          <div className="careers-actions">
            <a className="button button-primary" href="#open-roles">View open roles <LucideIcon name="arrowRight" size={17} /></a>
            <a className="button button-secondary" href="mailto:support@morlyiq.com">Email us</a>
          </div>
          <div className="careers-proof">
            <span><LucideIcon name="check" size={15} /> Remote-friendly</span>
            <span><LucideIcon name="check" size={15} /> Real product ownership</span>
            <span><LucideIcon name="check" size={15} /> Growing team</span>
          </div>
        </div>

        <div className="careers-visual" aria-label="Open roles by team">
          <span className="form-tooth"><Image src="/tooth.png" alt="" fill sizes="96px" /></span>
          <div className="careers-snapshot">
            <header>
              <div><small>HIRING NOW</small><b>Join the MorlyIQ team</b></div>
              <span>{loading ? "Loading" : `${jobs.length} open`}</span>
            </header>
            <div className="careers-snapshot-list">
              {teams.length > 0 ? teams.map(([name, count]) => (
                <article key={name}>
                  <span className="careers-snapshot-icon"><LucideIcon name={departmentIcons[name] || "users"} size={18} /></span>
                  <div><b>{name}</b><small>{count} {count === 1 ? "role" : "roles"}</small></div>
                  <LucideIcon name="arrowRight" size={16} />
                </article>
              )) : (
                <article className="careers-snapshot-empty">
                  <span className="careers-snapshot-icon"><LucideIcon name="briefcase" size={18} /></span>
                  <div>
                    <b>{loading ? "Checking open roles" : "No roles open right now"}</b>
                    <small>{loading ? "One moment please" : "New openings will appear here"}</small>
                  </div>
                </article>
              )}
            </div>
            <footer><span><i /> Applications open</span><b>Remote &amp; hybrid</b></footer>
          </div>
        </div>
      </div>
    </section>
  );
}
