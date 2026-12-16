"use client";

import { useEffect, useRef, useState } from "react";
import LucideIcon from "@/components/LucideIcon";
import ThemeSelect from "@/components/ThemeSelect";
import { experienceOptions } from "./careersData";
import { submitJobApplication } from "@/lib/websiteContent";

const MAX_RESUME_BYTES = 5 * 1024 * 1024;
const RESUME_PATTERN = /\.pdf$/i;

export default function ApplyModal({ job, onClose }) {
  const [experience, setExperience] = useState("");
  const [selectError, setSelectError] = useState(false);
  const [resumeName, setResumeName] = useState("");
  const [resumeFile, setResumeFile] = useState(null);
  const [resumeError, setResumeError] = useState("");
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const firstFieldRef = useRef(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    firstFieldRef.current?.focus();

    function onKeyDown(event) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.();
    };
  }, [onClose]);

  function onResumeChange(event) {
    const file = event.target.files?.[0];
    if (!file) {
      setResumeName("");
      setResumeFile(null);
      setResumeError("");
      return;
    }
    if (!RESUME_PATTERN.test(file.name)) {
      event.target.value = "";
      setResumeName("");
      setResumeError("Please upload a PDF document.");
      setResumeFile(null);
      return;
    }
    if (file.size > MAX_RESUME_BYTES) {
      event.target.value = "";
      setResumeName("");
      setResumeFile(null);
      setResumeError("Resume must be 5 MB or smaller.");
      return;
    }
    setResumeName(file.name);
    setResumeFile(file);
    setResumeError("");
  }

  async function submit(event) {
    event.preventDefault();
    if (!experience) {
      setSelectError(true);
      return;
    }
    setSelectError(false);
    setSubmitting(true);
    setSubmitError("");
    const form = new FormData(event.currentTarget);
    try {
      await submitJobApplication({
        jobId: job?.id || "",
        jobTitle: job?.title || "General application",
        name: form.get("name"),
        email: form.get("email"),
        phone: form.get("phone"),
        location: form.get("location"),
        experience,
        profile: form.get("profile"),
        message: form.get("message"),
      }, resumeFile);
      setSent(true);
    } catch (requestError) {
      setSubmitError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  const heading = job ? job.title : "General application";

  return (
    <div className="career-modal" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="career-modal-dialog book-demo-form-card career-apply-card" role="dialog" aria-modal="true" aria-labelledby="career-modal-title">
        <button type="button" className="career-modal-close" aria-label="Close application form" onClick={onClose}><LucideIcon name="x" size={20} /></button>
        {sent ? (
          <div className="demo-success">
            <span><LucideIcon name="check" size={36} /></span>
            <h2>Application received</h2>
            <p>Thanks for your interest in MorlyIQ. Our team will review your details and get back to you by email.</p>
            <button type="button" onClick={onClose}>Close</button>
          </div>
        ) : (
          <form onSubmit={submit}>
            <div className="career-modal-head">
              <span className="career-modal-tag">{job ? job.department.toUpperCase() : "OPEN APPLICATION"}</span>
              <h2 id="career-modal-title">Apply for {heading}</h2>
              <p>{job ? `${job.location} · ${job.type}` : "Tell us about yourself and the kind of role you are looking for."}</p>
            </div>
            <div className="form-two">
              <label><span className="field-title">Full name</span><input ref={firstFieldRef} name="name" type="text" required autoComplete="name" /></label>
              <label><span className="field-title">Email</span><input name="email" type="email" required autoComplete="email" /></label>
            </div>
            <div className="form-two">
              <label><span className="field-title">Phone <small>(optional)</small></span><input name="phone" type="tel" autoComplete="tel" /></label>
              <label><span className="field-title">Current location</span><input name="location" type="text" required autoComplete="address-level2" /></label>
            </div>
            <div className="form-two">
              <label><span className="field-title">Years of experience</span><ThemeSelect name="experience" value={experience} onChange={(value) => { setExperience(value); setSelectError(false); }} options={experienceOptions} placeholder="Choose…" invalid={selectError && !experience} /></label>
              <label><span className="field-title">LinkedIn / portfolio <small>(optional)</small></span><input name="profile" type="url" placeholder="https://" autoComplete="url" /></label>
            </div>
            {selectError && <p className="select-error-message">Please choose your years of experience.</p>}
            <label>
              <span className="field-title">Resume <small>(PDF, up to 5 MB)</small></span>
              <input className="career-file" name="resume" type="file" accept=".pdf,application/pdf" required onChange={onResumeChange} />
              {resumeName && !resumeError && <small className="career-file-name">Selected: {resumeName}</small>}
              {resumeError && <small className="career-file-error">{resumeError}</small>}
            </label>
            <label><span className="field-title">Cover note <small>(optional)</small></span><textarea name="message" rows="4" placeholder="Why MorlyIQ, and what would you bring to the team?" /></label>
            <label className="career-consent"><input name="consent" type="checkbox" required /><span>I agree that MorlyIQ may store my details to review my application.</span></label>
            {submitError && <p className="select-error-message" role="alert">{submitError}</p>}
            <button className="demo-submit" type="submit" disabled={submitting}>{submitting ? "Submitting..." : <>Submit application <LucideIcon name="send" size={18} /></>}</button>
            <p className="form-privacy">We&apos;ll only use these details to review your application.</p>
          </form>
        )}
      </div>
    </div>
  );
}
