"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import LucideIcon from "@/components/LucideIcon";
import { register, saveWebsiteSession } from "@/lib/websiteAuth";

export default function SignUpPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [createdUser, setCreatedUser] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setFieldErrors({});
    const form = new FormData(event.currentTarget);
    try {
      const session = await register(form.get("name"), form.get("email"), form.get("password"));
      saveWebsiteSession(session);
      setCreatedUser(session.user);
      setSubmitted(true);
    } catch (requestError) {
      setError(requestError.message);
      setFieldErrors(requestError.fields || {});
      setSubmitting(false);
    }
  }

  return <main className="signin-page signup-page">
    <section className="signin-showcase signup-showcase">
      <span className="signin-showcase-glow"/>
      <Link href="/" className="signin-brand">
        <span><Image src="/Morlyiq_logo1.png" alt="" fill sizes="42px" priority/></span>
        <b>Morly<span className="signup-brand-iq">IQ</span></b>
      </Link>
      <div className="signin-showcase-content signup-showcase-content">
        <div className="signin-dashboard-art" aria-hidden="true">
          <div className="signin-mini-dashboard signup-mini-dashboard">
            <span className="signup-card-icon"><LucideIcon name="building" size={24}/></span>
            <b>Your MorlyIQ account</b>
            <div><span><strong>1</strong><small>Secure profile</small></span><span><strong className="green">All</strong><small>Resources</small></span><span><strong>24/7</strong><small>Access</small></span></div>
            <i><em/></i>
          </div>
          <span className="signin-tooth"><Image src="/tooth.png" alt="" fill sizes="92px"/></span>
          <span className="signin-status"><i/>Secure account registration</span>
          <span className="signin-art-ring"><i className="orbit-moving-dot"/></span>
          <span className="signin-art-ring signin-art-ring-secondary"><i className="orbit-moving-dot is-mint"/></span>
        </div>
        <div><h1>Create your MorlyIQ account.</h1><p>Register securely to manage your independent website account and stay connected with MorlyIQ.</p></div>
      </div>
    </section>

    <section className="signin-panel signup-panel">
      <Link href="/" className="back-to-site"><LucideIcon name="arrowLeft" size={18}/><span>Back to site</span></Link>
      <div className="signin-form-wrap signup-form-wrap signup-simple-form">
        {!submitted ? <div className="signin-state signup-state">
          <span className="signup-kicker">CREATE YOUR ACCOUNT</span>
          <h2>Sign up</h2>
          <p>Enter your details to register with MorlyIQ.</p>
          {error && <div className="auth-form-error" role="alert">{error}</div>}
          <form onSubmit={submit}>
            <label>Name<input name="name" type="text" required minLength={2} maxLength={80} autoComplete="name"/>{fieldErrors.name && <small className="auth-field-error">{fieldErrors.name}</small>}</label>
            <label>Email<input name="email" type="email" required autoComplete="email"/>{fieldErrors.email && <small className="auth-field-error">{fieldErrors.email}</small>}</label>
            <label>Password<span className="signin-password"><input name="password" type={showPassword ? "text" : "password"} required minLength={8} autoComplete="new-password"/><button type="button" onClick={() => setShowPassword(!showPassword)}>{showPassword ? "Hide" : "Show"}</button></span>{fieldErrors.password ? <small className="auth-field-error">{fieldErrors.password}</small> : <small className="auth-field-hint">At least 8 characters with uppercase, lowercase and a number.</small>}</label>
            <button className="signin-submit signup-submit" type="submit" disabled={submitting}>{submitting ? "Creating account..." : <>Create account <LucideIcon name="arrowRight" size={18}/></>}</button>
          </form>
          <p className="signup-login-link">Already have an account? <Link href="/sign-in">Sign in</Link></p>
        </div> : <div className="signin-state recovery-state sent signup-success auth-success-card">
          <div className="auth-success-symbol"><span/><LucideIcon name="check" size={30}/></div>
          <span className="auth-success-kicker">ACCOUNT CREATED</span>
          <h2>Welcome to MorlyIQ, {createdUser?.name.split(" ")[0]}!</h2>
          <p>Your independent website account has been created and securely signed in.</p>
          <div className="auth-success-profile">
            <span className="auth-success-avatar">{createdUser?.name.charAt(0).toUpperCase()}</span>
            <span><b>{createdUser?.name}</b><small>{createdUser?.email}</small></span>
            <LucideIcon name="shieldCheck" size={22}/>
          </div>
          <Link className="auth-success-action" href="/">Explore MorlyIQ <LucideIcon name="arrowRight" size={18}/></Link>
          <small className="auth-success-note"><LucideIcon name="lock" size={14}/> Account protected with a secure session</small>
        </div>}
      </div>
      <p className="signin-help">Need help? <a href="mailto:support@morlyiq.com">Contact support</a></p>
    </section>
  </main>;
}
