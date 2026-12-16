"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { clearWebsiteSession, getWebsiteAccount, loadWebsiteSession, logoutWebsiteAccount } from "@/lib/websiteAuth";

const links = [
  ["How it works", "/how-it-works"],
  ["Platform", "/platform"],
  ["Pricing", "/pricing"],
  ["Roles", "/roles"],
  ["Security", "/security"],
  ["Careers", "/careers"],
  ["Get started", "/get-started"],
];

export default function Header() {
  const pathname = usePathname();
  const mobileNavRef = useRef(null);
  const [websiteUser, setWebsiteUser] = useState(null);
  const closeMobileNav = () => mobileNavRef.current?.removeAttribute("open");

  useEffect(() => {
    const session = loadWebsiteSession();
    if (!session?.token) return;
    getWebsiteAccount(session.token)
      .then(({ user }) => setWebsiteUser(user))
      .catch(() => clearWebsiteSession());
  }, []);

  async function signOut() {
    const session = loadWebsiteSession();
    if (session?.token) await logoutWebsiteAccount(session.token).catch(() => {});
    clearWebsiteSession();
    setWebsiteUser(null);
    closeMobileNav();
  }

  return (
    <div className="site-header-bar">
    <header className="site-header">
      <Link className="brand" href="/" aria-label="MorlyIQ home">
        <span className="brand-mark"><Image src="/Morlyiq_logo1.png" alt="" fill sizes="48px" priority /></span>
        <span>
          <strong><span>Morly</span><span className="brand-iq">IQ</span></strong>
          <small>DENTAL PRACTICE INTELLIGENCE</small>
        </span>
      </Link>
      <nav className="main-nav" aria-label="Main navigation">
        {links.map(([label, href]) => {
          const isActive = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              className={isActive ? "active" : undefined}
              key={href}
              href={href}
              aria-current={isActive ? "page" : undefined}
            >
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="header-actions">
        {websiteUser
          ? <button className="sign-in account-signout" type="button" onClick={signOut}>Sign out · {websiteUser.name.split(" ")[0]}</button>
          : <Link className="sign-in" href="/sign-in">Sign in</Link>}
        <Link className="button button-primary button-small" href="/book-demo">Book a demo</Link>
        <details className="mobile-nav" ref={mobileNavRef}>
          <summary aria-label="Open navigation"><span /><span /><span /></summary>
          <nav aria-label="Mobile navigation">
            {links.map(([label, href]) => {
              const isActive = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  className={isActive ? "active" : undefined}
                  key={href}
                  href={href}
                  aria-current={isActive ? "page" : undefined}
                  onClick={closeMobileNav}
                >
                  {label}
                </Link>
              );
            })}
            {websiteUser
              ? <button className="mobile-account-signout" type="button" onClick={signOut}>Sign out · {websiteUser.name.split(" ")[0]}</button>
              : <Link href="/sign-in" onClick={closeMobileNav}>Sign in</Link>}
          </nav>
        </details>
      </div>
    </header>
    </div>
  );
}
