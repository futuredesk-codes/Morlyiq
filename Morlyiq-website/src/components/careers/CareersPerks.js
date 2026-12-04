import LucideIcon from "@/components/LucideIcon";
import { perks } from "./careersData";

export default function CareersPerks() {
  return (
    <section className="careers-perks">
      <div className="section-inner">
        <div className="section-heading center">
          <span className="kicker">WHY MORLYIQ</span>
          <h2>A team that cares about <br />the work and the people.</h2>
        </div>
        <div className="careers-perks-grid">
          {perks.map(([icon, title, copy]) => (
            <article key={title}>
              <span className="careers-perk-icon"><LucideIcon name={icon} size={24} /></span>
              <h3>{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
