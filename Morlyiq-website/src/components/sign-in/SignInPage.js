"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import LucideIcon from "@/components/LucideIcon";
import {
  forgotPassword,
  login,
  resetPassword,
  saveWebsiteSession,
  verifyResetCode,
} from "@/lib/websiteAuth";

export default function SignInPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [mode, setMode] = useState("login");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [email, setEmail] = useState("");
  const [signedInUser, setSignedInUser] = useState(null);
  const [resendIn, setResendIn] = useState(0);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resetToken, setResetToken] = useState("");

  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const timer = window.setInterval(() => setResendIn((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [resendIn]);

  function switchMode(next) {
    setMode(next);
    if (next !== "new-password") setResetToken("");
    setError("");
    setNotice("");
  }

  async function submitLogin(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const submittedEmail = String(form.get("email") || "").trim();
    setEmail(submittedEmail);
    setSubmitting(true);
    setError("");
    try {
      const result = await login(submittedEmail, form.get("password"));
      saveWebsiteSession(result);
      setSignedInUser(result.user);
      setSubmitting(false);
    } catch (requestError) {
      setError(requestError.message);
      setSubmitting(false);
    }
  }

  async function sendRecovery(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const submittedEmail = String(form.get("email") || "").trim();
    setEmail(submittedEmail);
    setSubmitting(true);
    setError("");
    try {
      await forgotPassword(submittedEmail);
      setResetToken("");
      setMode("reset");
      setNotice("If a website account exists for this email, a 6-digit code has been sent. It expires in 10 minutes.");
      setResendIn(60);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function resendRecovery() {
    if (!email || resendIn > 0) return;
    setSubmitting(true);
    setError("");
    try {
      await forgotPassword(email);
      setResetToken("");
      setNotice("A new reset code has been requested. Check your inbox and spam folder.");
      setResendIn(60);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmResetCode(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    setError("");
    try {
      const result = await verifyResetCode(email, form.get("code"));
      setResetToken(result.resetToken);
      setMode("new-password");
      setNotice("Code verified. You can now create a new password.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function submitReset(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const nextPassword = String(form.get("newPassword") || "");
    if (nextPassword !== form.get("confirmPassword")) {
      setError("Passwords do not match");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await resetPassword(resetToken, nextPassword);
      setResetToken("");
      setMode("login");
      setNotice("Password reset successfully. Sign in with your new password.");
    } catch (requestError) {
      setError(requestError.message);
      if (requestError.code === "RESET_VERIFICATION_EXPIRED") {
        setResetToken("");
        setMode("reset");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return <main className="signin-page">
    <section className="signin-showcase">
      <span className="signin-showcase-glow"/>
      <Link href="/" className="signin-brand"><span><Image src="/Morlyiq_logo1.png" alt="" fill sizes="42px"/></span><b>MorlyIQ</b></Link>
      <div className="signin-showcase-content">
        <div className="signin-dashboard-art" aria-hidden="true"><div className="signin-mini-dashboard"><b>Welcome back</b><div><span><strong>1</strong><small>Secure profile</small></span><span><strong className="green">All</strong><small>Resources</small></span><span><strong>24/7</strong><small>Access</small></span></div><i><em/></i></div><span className="signin-tooth"><Image src="/tooth.png" alt="" fill sizes="92px"/></span><span className="signin-status"><i/>Website account secured</span><span className="signin-art-ring"><i className="orbit-moving-dot"/></span><span className="signin-art-ring signin-art-ring-secondary"><i className="orbit-moving-dot is-mint"/></span></div>
        <div><h1>Your MorlyIQ account, ready.</h1><p>Sign in to access your independent website profile and stay connected with MorlyIQ.</p></div>
      </div>
    </section>

    <section className="signin-panel">
      <Link href="/" className="back-to-site"><LucideIcon name="arrowLeft" size={18}/><span>Back to site</span></Link>
      <div className="signin-form-wrap">
        <div className="signin-state">
          {mode === "login" && !signedInUser && <>
            <h2>Sign in</h2><p>Welcome back to MorlyIQ.</p>
            {notice && <div className="auth-form-notice" role="status">{notice}</div>}
            {error && <div className="auth-form-error" role="alert">{error}</div>}
            <form onSubmit={submitLogin}>
              <label>Email<input name="email" type="email" required autoComplete="email" defaultValue={email}/></label>
              <label>Password<span className="signin-password"><input name="password" type={showPassword ? "text" : "password"} required autoComplete="current-password"/><button type="button" onClick={() => setShowPassword(!showPassword)}>{showPassword ? "Hide" : "Show"}</button></span></label>
              <button className="forgot-password" type="button" onClick={() => switchMode("forgot")}>Forgot password?</button>
              <button className="signin-submit" type="submit" disabled={submitting}>{submitting ? "Signing in..." : "Sign in"}</button>
            </form>
            <p className="signin-create-account">Don&apos;t have an account? <Link href="/sign-up">Create your account</Link></p>
          </>}

          {mode === "login" && signedInUser && <div className="recovery-state sent auth-success-card">
            <div className="auth-success-symbol"><span/><LucideIcon name="check" size={30}/></div>
            <span className="auth-success-kicker">SIGN IN COMPLETE</span>
            <h2>Welcome back, {signedInUser.name.split(" ")[0]}!</h2>
            <p>Your independent MorlyIQ website account is securely active on this device.</p>
            <div className="auth-success-profile">
              <span className="auth-success-avatar">{signedInUser.name.charAt(0).toUpperCase()}</span>
              <span><b>{signedInUser.name}</b><small>{signedInUser.email}</small></span>
              <LucideIcon name="shieldCheck" size={22}/>
            </div>
            <Link className="auth-success-action" href="/">Continue to website <LucideIcon name="arrowRight" size={18}/></Link>
            <small className="auth-success-note"><LucideIcon name="lock" size={14}/> Secure website session</small>
          </div>}

          {mode === "forgot" && <>
            <span className="recovery-icon"><LucideIcon name="key" size={27}/></span>
            <h2>Reset your password</h2><p>Enter your account email and we&apos;ll send a secure 6-digit code.</p>
            {error && <div className="auth-form-error" role="alert">{error}</div>}
            <form onSubmit={sendRecovery}><label>Email<input name="email" type="email" required autoComplete="email" defaultValue={email}/></label><button className="signin-submit" type="submit" disabled={submitting}>{submitting ? "Sending..." : "Send reset code"}</button></form>
            <button className="back-to-login" type="button" onClick={() => switchMode("login")}><LucideIcon name="arrowLeft" size={17}/> Back to sign in</button>
          </>}

          {mode === "reset" && <>
            <span className="recovery-icon"><LucideIcon name="shieldCheck" size={27}/></span>
            <h2>Enter your reset code</h2><p>Use the 6-digit code sent to <b>{email}</b>.</p>
            {notice && <div className="auth-form-notice" role="status">{notice}</div>}
            {error && <div className="auth-form-error" role="alert">{error}</div>}
            <form onSubmit={confirmResetCode}>
              <label>Reset code<input className="reset-code-input" name="code" type="text" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="000000" required autoComplete="one-time-code"/></label>
              <button className="signin-submit" type="submit" disabled={submitting}>{submitting ? "Verifying..." : "Verify code"}</button>
            </form>
            <div className="recovery-actions">
              <button className="back-to-login" type="button" onClick={() => switchMode("forgot")}><LucideIcon name="arrowLeft" size={17}/> Change email</button>
              <button className="recovery-resend" type="button" disabled={submitting || resendIn > 0} onClick={resendRecovery}>{resendIn > 0 ? `Resend in ${resendIn}s` : "Resend code"}</button>
            </div>
          </>}

          {mode === "new-password" && <>
            <span className="recovery-icon success"><LucideIcon name="check" size={27}/></span>
            <h2>Create a new password</h2><p>Your reset code is verified. Choose a strong password for your website account.</p>
            {notice && <div className="auth-form-notice" role="status">{notice}</div>}
            {error && <div className="auth-form-error" role="alert">{error}</div>}
            <form onSubmit={submitReset}>
              <label>New password<span className="signin-password"><input name="newPassword" type={showNewPassword ? "text" : "password"} minLength={8} required autoComplete="new-password"/><button type="button" onClick={() => setShowNewPassword(!showNewPassword)}>{showNewPassword ? "Hide" : "Show"}</button></span><small className="auth-field-hint">At least 8 characters with uppercase, lowercase and a number.</small></label>
              <label>Confirm password<input name="confirmPassword" type={showNewPassword ? "text" : "password"} minLength={8} required autoComplete="new-password"/></label>
              <button className="signin-submit" type="submit" disabled={submitting}>{submitting ? "Resetting..." : "Reset password"}</button>
            </form>
            <button className="back-to-login" type="button" onClick={() => switchMode("login")}><LucideIcon name="arrowLeft" size={17}/> Back to sign in</button>
          </>}
        </div>
      </div>
      <p className="signin-help">Need help? <a href="mailto:support@morlyiq.com">Contact support</a></p>
    </section>
  </main>;
}
