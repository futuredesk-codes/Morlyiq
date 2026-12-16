import nodemailer from "nodemailer";

let transporter;
const getTransporter = () => {
  const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST) return null;
  transporter ||= nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT) || 587,
    secure: SMTP_SECURE === "true",
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 30_000,
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
  });
  return transporter;
};

const escapeHtml = (value = "") =>
  String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));

const calendarDate = (value) => new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

export async function sendWebsiteDemoInvitation({ to, name, practiceName, contactAt, durationMinutes, timeZone, note, requestId }) {
  const transport = getTransporter();
  if (!transport) return { sent: false, reason: "Email is not configured on the server" };
  const start = new Date(contactAt);
  const end = new Date(start.getTime() + durationMinutes * 60_000);
  const scheduled = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(start);
  const cleanNote = String(note || "").trim();
  const noteText = cleanNote ? `\nNote from MorlyIQ: ${cleanNote}\n` : "";
  const text = `Hi ${name},\n\nYour MorlyIQ demo has been scheduled.\n\nPractice: ${practiceName}\nDate and time: ${scheduled}\nDuration: ${durationMinutes} minutes\n${noteText}\nOur team will contact you using the details submitted with your demo request. A calendar invitation is attached.\n\n— MorlyIQ`;
  const noteHtml = cleanNote ? `<div style="margin:18px 0;padding:13px 15px;border-radius:9px;background:#F4F7FD;color:#44516C;font-size:14px"><b>Note from MorlyIQ</b><br>${escapeHtml(cleanNote).replace(/\n/g, "<br>")}</div>` : "";
  const html = `<div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:auto;color:#0F1B33">
    <div style="background:#0B3B8C;color:#fff;padding:17px 22px;border-radius:12px 12px 0 0;font-size:18px;font-weight:700">Your MorlyIQ demo is scheduled</div>
    <div style="border:1px solid #DFE6F5;border-top:0;padding:24px;border-radius:0 0 12px 12px">
      <p style="margin-top:0">Hi ${escapeHtml(name)},</p>
      <p>We look forward to speaking with you about <b>${escapeHtml(practiceName)}</b>.</p>
      <div style="margin:20px 0;padding:18px;border-radius:11px;background:#EEF3FF;border:1px solid #D7E2FC">
        <div style="font-size:12px;font-weight:700;color:#5E6C87;text-transform:uppercase;letter-spacing:.5px">Scheduled contact time</div>
        <div style="margin-top:7px;font-size:17px;font-weight:700;color:#0B3B8C">${escapeHtml(scheduled)}</div>
        <div style="margin-top:5px;font-size:13px;color:#5E6C87">${escapeHtml(durationMinutes)} minutes · ${escapeHtml(timeZone)}</div>
      </div>
      ${noteHtml}
      <p style="font-size:14px;color:#5E6C87;line-height:1.55">Our team will contact you using the details submitted with your demo request. A calendar invitation is attached.</p>
    </div></div>`;
  const calendar = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//MorlyIQ//Website Demo//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:REQUEST",
    "BEGIN:VEVENT",
    `UID:website-demo-${requestId}@morlyiq.com`,
    `DTSTAMP:${calendarDate(new Date())}`,
    `DTSTART:${calendarDate(start)}`,
    `DTEND:${calendarDate(end)}`,
    "SUMMARY:MorlyIQ product demo",
    `DESCRIPTION:MorlyIQ demo for ${String(practiceName).replace(/[\r\n,;]/g, " ")}`,
    "STATUS:CONFIRMED",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  try {
    await transport.sendMail({
      from: process.env.MAIL_FROM || process.env.SMTP_USER,
      to,
      subject: `MorlyIQ demo scheduled for ${scheduled}`,
      text,
      html,
      icalEvent: { filename: "morlyiq-demo.ics", method: "REQUEST", content: calendar },
    });
    return { sent: true };
  } catch (error) {
    console.error(`[Admin Email] Demo invitation to ${to} failed: ${error.message}`);
    return { sent: false, reason: "The demo invitation email could not be sent" };
  }
}

export async function sendAdminLeadReminder({ to, name, practiceName, title, dueAt, type, actionPath, messageId }) {
  const transport = getTransporter();
  if (!transport) return { sent: false, reason: "SMTP is not configured" };
  const configured = String(process.env.ADMIN_APP_URL || (process.env.NODE_ENV === "production" ? "" : "http://localhost:5174")).trim();
  let target;
  try {
    const base = new URL(configured);
    if (!["http:", "https:"].includes(base.protocol)) throw new Error("Invalid protocol");
    base.pathname = base.pathname.replace(/\/login\/?$/i, "").replace(/\/$/, "") + "/leads";
    base.search = new URLSearchParams(actionPath.split("?")[1] || "").toString();
    base.hash = "";
    target = base.toString();
  } catch { return { sent: false, reason: "ADMIN_APP_URL is not configured correctly" }; }
  const label = type === "followup" ? "Follow-up" : "Task";
  const due = new Date(dueAt).toISOString().replace("T", " ").replace(".000Z", " UTC");
  const text = `Hi ${name},\n\nYour ${label.toLowerCase()} is due.\nLead: ${practiceName}\nAction: ${title}\nDue: ${due}\n\nOpen lead: ${target}\n\nMorlyIQ Admin`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:540px;margin:auto;color:#0F1B33"><h2>${label} reminder</h2><p>Hi ${escapeHtml(name)},</p><p>Your ${label.toLowerCase()} is due.</p><p><b>Lead:</b> ${escapeHtml(practiceName)}<br><b>Action:</b> ${escapeHtml(title)}<br><b>Due:</b> ${escapeHtml(due)}</p><p><a href="${escapeHtml(target)}">Open lead in MorlyIQ</a></p></div>`;
  try {
    await transport.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject: `${label} reminder: ${practiceName}`, text, html, messageId });
    return { sent: true };
  } catch {
    return { sent: false, reason: "SMTP delivery failed" };
  }
}

export async function sendAdminInvite({ to, name, role, client, invitationUrl, expiresInDays, invitedBy }) {
  const transport = getTransporter();
  if (!transport) return { sent: false, reason: "Email is not configured on the server" };

  const text = `Hi ${name},\n\n${invitedBy} invited you to MorlyIQ Admin as ${role}.\nTenant: ${client || "Platform"}\nEmail: ${to}\n\nCreate your password and accept the invitation: ${invitationUrl}\n\nThis secure link can be used once and expires in ${expiresInDays} days.\n\n— MorlyIQ`;
  const html = `<div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:auto;color:#0F1B33">
    <div style="background:#0B3B8C;color:#fff;padding:16px 22px;border-radius:12px 12px 0 0;font-size:17px;font-weight:700">MorlyIQ Admin</div>
    <div style="border:1px solid #DFE6F5;border-top:0;padding:22px;border-radius:0 0 12px 12px">
      <p>Hi ${escapeHtml(name)},</p>
      <p><b>${escapeHtml(invitedBy)}</b> invited you as <b>${escapeHtml(role)}</b>.</p>
      <p style="font-size:14px;color:#5E6C87">Tenant: ${escapeHtml(client || "Platform")}</p>
      <table style="margin:14px 0;font-size:14px"><tr><td style="padding-right:14px;color:#5E6C87">Email</td><td><b>${escapeHtml(to)}</b></td></tr><tr><td style="padding-right:14px;color:#5E6C87">Role</td><td><b>${escapeHtml(role)}</b></td></tr></table>
      <p><a href="${escapeHtml(invitationUrl)}" style="display:inline-block;background:#0B3B8C;color:#fff;text-decoration:none;padding:10px 20px;border-radius:9px;font-weight:700">Create password &amp; accept invitation</a></p>
      <p style="font-size:12px;color:#8C97AE">This secure link can be used once and expires in ${escapeHtml(expiresInDays)} days. Your assigned tenant, role and permissions will remain unchanged.</p>
    </div></div>`;

  try {
    await transport.sendMail({
      from: process.env.MAIL_FROM || process.env.SMTP_USER,
      to,
      subject: "You have been invited to MorlyIQ Admin",
      text,
      html,
    });
    return { sent: true };
  } catch (error) {
    console.error(`[Admin Email] Invite to ${to} failed: ${error.message}`);
    return { sent: false, reason: "The invitation email could not be sent" };
  }
}

export async function sendClientOnboardingInvite({ to, ownerName, practiceName, planName, onboardingUrl }) {
  const transport = getTransporter();
  if (!transport) return { sent: false, reason: "Email is not configured on the server" };

  const text = `Hi ${ownerName},\n\nYou have been invited to set up ${practiceName} on MorlyIQ.\nPlan: ${planName}\n\nComplete secure payment and create your password: ${onboardingUrl}\n\nThis link expires in 7 days.\n\n— MorlyIQ`;
  const html = `<div style="font-family:Inter,Arial,sans-serif;max-width:540px;margin:auto;color:#0F1B33">
    <div style="background:#0B3B8C;color:#fff;padding:16px 22px;border-radius:12px 12px 0 0;font-size:17px;font-weight:700">Welcome to MorlyIQ</div>
    <div style="border:1px solid #DFE6F5;border-top:0;padding:22px;border-radius:0 0 12px 12px">
      <p>Hi ${escapeHtml(ownerName)},</p>
      <p>You have been invited to set up <b>${escapeHtml(practiceName)}</b> on MorlyIQ.</p>
      <p style="font-size:14px;color:#5E6C87">Selected plan: <b>${escapeHtml(planName)}</b></p>
      <p style="margin:20px 0"><a href="${escapeHtml(onboardingUrl)}" style="display:inline-block;background:#0B3B8C;color:#fff;text-decoration:none;padding:11px 20px;border-radius:9px;font-weight:700">Continue to secure checkout</a></p>
      <p style="font-size:12px;color:#8C97AE">Stripe securely handles payment details. After payment, you will create your MorlyIQ password. This invitation expires in 7 days.</p>
    </div></div>`;

  try {
    await transport.sendMail({
      from: process.env.MAIL_FROM || process.env.SMTP_USER,
      to,
      subject: `Set up ${practiceName} on MorlyIQ`,
      text,
      html,
    });
    return { sent: true };
  } catch (error) {
    console.error(`[Admin Email] Client onboarding invite to ${to} failed: ${error.message}`);
    return { sent: false, reason: "The invitation email could not be sent" };
  }
}

export async function sendClientPurchaseConfirmation({ to, ownerName, practiceName, planName, price, currency, period, onboardingUrl = "" }) {
  const transport = getTransporter();
  if (!transport) return { sent: false, reason: "Email is not configured on the server" };
  const amount = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency || "USD",
    maximumFractionDigits: Number(price) % 1 ? 2 : 0,
  }).format(Number(price) || 0);
  const passwordSetupText = onboardingUrl
    ? `\nCreate your Client Panel password: ${onboardingUrl}\n`
    : "\nReturn to your secure onboarding page to create your Client Panel password and activate the account.\n";
  const passwordSetupHtml = onboardingUrl
    ? `<p style="margin:20px 0"><a href="${escapeHtml(onboardingUrl)}" style="display:inline-block;background:#0B3B8C;color:#fff;text-decoration:none;padding:11px 20px;border-radius:9px;font-weight:700">Create Client Panel password</a></p>`
    : "";
  const text = `Hi ${ownerName},\n\nYour MorlyIQ payment was successful.\n\nPractice: ${practiceName}\nPlan: ${planName}\nAmount: ${amount} per ${period}\n\nReturn to your secure onboarding page to create your Client Panel password and activate the account.\n\n— MorlyIQ`;
  const html = `<div style="font-family:Inter,Arial,sans-serif;max-width:540px;margin:auto;color:#0F1B33">
    <div style="background:#0B3B8C;color:#fff;padding:16px 22px;border-radius:12px 12px 0 0;font-size:17px;font-weight:700">Payment successful</div>
    <div style="border:1px solid #DFE6F5;border-top:0;padding:22px;border-radius:0 0 12px 12px">
      <p>Hi ${escapeHtml(ownerName)},</p>
      <p>Your MorlyIQ subscription payment for <b>${escapeHtml(practiceName)}</b> was successful.</p>
      <div style="margin:18px 0;padding:16px;border-radius:10px;background:#EEF3FF;border:1px solid #D7E2FC">
        <div><b>${escapeHtml(planName)}</b></div>
        <div style="margin-top:6px;color:#4F5E7A">${escapeHtml(amount)} per ${escapeHtml(period)}</div>
      </div>
      <p style="font-size:14px;color:#5E6C87;line-height:1.55">Return to your secure onboarding page to create your Client Panel password and activate the account.</p>
      ${passwordSetupHtml}
    </div></div>`;
  try {
    await transport.sendMail({
      from: process.env.MAIL_FROM || process.env.SMTP_USER,
      to,
      subject: `MorlyIQ payment confirmed — ${planName}`,
      text: onboardingUrl ? `${text}${passwordSetupText}` : text,
      html,
    });
    return { sent: true };
  } catch (error) {
    console.error(`[Admin Email] Purchase confirmation to ${to} failed: ${error.message}`);
    return { sent: false, reason: "The purchase confirmation email could not be sent" };
  }
}
