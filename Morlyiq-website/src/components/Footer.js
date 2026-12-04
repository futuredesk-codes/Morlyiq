import Image from "next/image";
import Link from "next/link";

export default function Footer() {
  return (
    <footer className="footer">
      <div className="section-inner footer-main">
        <div className="footer-brand">
          <Link className="footer-wordmark" href="/" aria-label="MorlyIQ home">
            <Image
              src="/MORLYIQ Dental Intelligence Logo.png"
              alt="MorlyIQ — Dental Practice Intelligence"
              width={326}
              height={109}
              sizes="(max-width: 480px) 240px, 290px"
            />
          </Link>
          <p>Dental insurance verification and revenue cycle, for practices with one clinic or many.</p>
        </div>
        <nav aria-label="Footer">
          <div><b>Product</b><Link href="/how-it-works">How it works</Link><Link href="/platform">Platform</Link><Link href="/pricing">Pricing</Link><Link href="/roles">Roles</Link></div>
          <div><b>Company</b><Link href="/security">Security</Link><Link href="/careers">Careers</Link><Link href="/get-started">Get started</Link><Link href="/#demo">Contact</Link><Link href="/sign-in">Sign in</Link></div><div><b>Legal</b><Link href="/terms-and-conditions">Terms and Conditions</Link><Link href="/privacy-policy">Privacy Policy</Link><Link href="/refund-policy">Refund Policy</Link><Link href="/cancellation-policy">Cancellation Policy</Link></div>
        </nav>
      </div>
      <div className="section-inner copyright">© 2026 MorlyIQ. Coverage estimates are supporting information, not a guarantee of approval or reimbursement.</div>
    </footer>
  );
}
