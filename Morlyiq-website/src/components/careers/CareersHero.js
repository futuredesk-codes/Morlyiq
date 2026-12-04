import Image from "next/image";
import LucideIcon from "@/components/LucideIcon";
import { jobs, departments } from "./careersData";

const departmentIcons = {
  Engineering: "dashboard",
  "Product & Design": "eye",
  "Customer Success": "lifeBuoy",
  "Sales & Marketing": "chart",
};

export default function CareersHero() {
  const teams = departments
    .filter((name) => name !== "All")
    .map((name) => [name, jobs.filter((job) => job.department === name).length]);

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
          <span className="form-tooth"><Image src="/tooth.png" alt="" fill sizes="125px" /></span>
          <div className="careers-snapshot">
            <header>
              <div><small>HIRING NOW</small><b>Join the MorlyIQ team</b></div>
              <span>{jobs.length} open</span>
            </header>
            <div className="careers-snapshot-list">
              {teams.map(([name, count]) => (
                <article key={name}>
                  <span className="careers-snapshot-icon"><LucideIcon name={departmentIcons[name] || "users"} size={18} /></span>
                  <div><b>{name}</b><small>{count} {count === 1 ? "role" : "roles"}</small></div>
                  <LucideIcon name="arrowRight" size={16} />
                </article>
              ))}
            </div>
            <footer><span><i /> Applications open</span><b>Remote &amp; hybrid</b></footer>
          </div>
        </div>
      </div>
    </section>
  );
}
