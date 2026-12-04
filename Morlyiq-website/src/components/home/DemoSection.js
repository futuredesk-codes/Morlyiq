import Image from "next/image";
import Link from "next/link";
import { SUPPORT_GMAIL_URL } from "@/lib/contact";

export default function DemoSection() {
  return (
    <section className="demo-section" id="demo">
      <div className="demo-visual" aria-hidden="true">
        <div className="demo-orbits">
          <i className="orbit-moving-dot" />
          <span className="demo-orbit-inner"><i className="orbit-moving-dot is-mint" /></span>
        </div>
      </div>
      <div className="demo-inner">
        <div>
          <h2>See MorlyIQ on your own<br />patient schedule.</h2>
          <p>A 30-minute walkthrough of verification, claims and remittances — set up for your clinics and roles.</p>
        </div>
        <div className="demo-actions">
          <Link className="button button-white" href="/book-demo">Book a demo</Link>
          <a className="button button-outline-light" href={SUPPORT_GMAIL_URL} target="_blank" rel="noopener noreferrer">Contact support</a>
        </div>
      </div>
    </section>
  );
}
