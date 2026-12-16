import crypto from "crypto";
import jwt from "jsonwebtoken";
import { WebsiteUser } from "../../models/website/WebsiteUser.js";
import { WebsiteSession } from "../../models/website/WebsiteSession.js";
import { signWebsiteToken, websiteJwtSecret } from "../../middlewares/website/websiteAuth.js";
import { created, fail, invalid, ok } from "../../utils/client/apiResponse.js";
import { isEmailConfigured, sendPasswordResetCode } from "../../services/client/emailService.js";
import { attempts } from "../../services/client/attemptGuard.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESET_MINUTES = 10;
const RESET_RESEND_SECONDS = 60;
const RESET_REQUEST_LIMIT = 5;
const RESET_REQUEST_WINDOW_MS = 10 * 60 * 1000;
const resetRequestWindows = new Map();
const normEmail = (value) => String(value || "").trim().toLowerCase();
const publicUser = (user) => ({ id: user.id, name: user.name, email: user.email });
const clientIp = (req) => String(req.ip || req.socket?.remoteAddress || "").replace(/^::ffff:/, "");
const resetRequestBlockedFor = (key) => {
  const now = Date.now();
  const current = resetRequestWindows.get(key);
  if (!current || current.expiresAt <= now) {
    resetRequestWindows.set(key, { count: 1, expiresAt: now + RESET_REQUEST_WINDOW_MS });
    return 0;
  }
  if (current.count >= RESET_REQUEST_LIMIT) return Math.ceil((current.expiresAt - now) / 1000);
  current.count += 1;
  return 0;
};
const resetHash = (userId, code) => crypto
  .createHmac("sha256", websiteJwtSecret())
  .update(`website-reset:${userId}:${String(code).trim()}`)
  .digest("hex");
const safeHashMatch = (stored, expected) => {
  if (!stored || stored.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(stored, "hex"), Buffer.from(expected, "hex"));
};

async function startSession(user, req) {
  const session = await WebsiteSession.create({
    userId: user._id,
    userAgent: String(req.headers["user-agent"] || "").slice(0, 300),
    ip: clientIp(req),
    expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000),
  });
  user.lastLoginAt = new Date();
  await user.save();
  return { token: signWebsiteToken(user, session.id), user: publicUser(user) };
}

export const register = async (req, res) => {
  const name = String(req.body.name || "").trim();
  const email = normEmail(req.body.email);
  const password = String(req.body.password || "");
  const errors = [];
  if (name.length < 2 || name.length > 80) errors.push({ field: "name", message: "Name must be between 2 and 80 characters" });
  if (!EMAIL_RE.test(email)) errors.push({ field: "email", message: "Enter a valid email address" });
  if (password.length < 8) errors.push({ field: "password", message: "Password must be at least 8 characters" });
  if (password && (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password))) {
    errors.push({ field: "password", message: "Use an uppercase letter, lowercase letter and number" });
  }
  if (errors.length) return invalid(res, errors);
  if (await WebsiteUser.exists({ email })) {
    return fail(res, 409, "A website account already exists for this email", { code: "EMAIL_ALREADY_REGISTERED" });
  }

  try {
    const user = await WebsiteUser.create({ name, email, password, passwordChangedAt: new Date() });
    return created(res, "Website account created", await startSession(user, req));
  } catch (error) {
    if (error?.code === 11000) {
      return fail(res, 409, "A website account already exists for this email", { code: "EMAIL_ALREADY_REGISTERED" });
    }
    throw error;
  }
};

export const login = async (req, res) => {
  const email = normEmail(req.body.email);
  const password = String(req.body.password || "");
  if (!EMAIL_RE.test(email) || !password) {
    return invalid(res, [
      ...(!EMAIL_RE.test(email) ? [{ field: "email", message: "Enter a valid email address" }] : []),
      ...(!password ? [{ field: "password", message: "Password is required" }] : []),
    ]);
  }

  const user = await WebsiteUser.findOne({ email }).select("+password");
  if (!user || !(await user.matchesPassword(password))) {
    return fail(res, 401, "Invalid email or password", { code: "INVALID_CREDENTIALS" });
  }
  if (user.status !== "active") return fail(res, 403, "This website account is not active", { code: "ACCOUNT_INACTIVE" });
  return ok(res, "Signed in successfully", await startSession(user, req));
};

async function issueResetCode(user) {
  const code = String(crypto.randomInt(100000, 1000000));
  user.passwordReset.hash = resetHash(user.id, code);
  user.passwordReset.expiresAt = new Date(Date.now() + RESET_MINUTES * 60 * 1000);
  user.passwordReset.sentAt = new Date();
  await user.save();
  return sendPasswordResetCode({ to: user.email, name: user.name, code, minutes: RESET_MINUTES });
}

export const forgotPassword = async (req, res) => {
  const email = normEmail(req.body.email);
  if (!EMAIL_RE.test(email)) return invalid(res, [{ field: "email", message: "Enter a valid email address" }]);
  if (!isEmailConfigured()) return fail(res, 503, "Password reset email is unavailable right now", { code: "EMAIL_UNAVAILABLE" });

  const requestKey = `website-forgot:${clientIp(req) || "unknown"}`;
  const wait = resetRequestBlockedFor(requestKey);
  if (wait) return fail(res, 429, `Too many reset requests. Try again in ${Math.ceil(wait / 60)} minute(s).`, { code: "TOO_MANY_REQUESTS" });

  ok(res, "If a website account exists for that email, a reset code has been sent.");
  try {
    const user = await WebsiteUser.findOne({ email, status: "active" }).select("+passwordReset.hash +passwordReset.expiresAt +passwordReset.sentAt");
    const sentAt = user?.passwordReset?.sentAt?.getTime?.() || 0;
    if (user && Date.now() - sentAt >= RESET_RESEND_SECONDS * 1000) await issueResetCode(user);
  } catch (error) {
    console.error(`[Website Auth] Password reset email failed: ${error.message}`);
  }
};

export const verifyResetCode = async (req, res) => {
  const email = normEmail(req.body.email);
  const code = String(req.body.code || "").replace(/\s/g, "");
  const errors = [];
  if (!EMAIL_RE.test(email)) errors.push({ field: "email", message: "Enter a valid email address" });
  if (!/^\d{6}$/.test(code)) errors.push({ field: "code", message: "Enter the 6-digit reset code" });
  if (errors.length) return invalid(res, errors);

  const key = `website-reset:${email}`;
  const wait = attempts.blockedFor(key);
  if (wait) return fail(res, 429, `Too many wrong codes. Try again in ${Math.ceil(wait / 60)} minute(s).`, { code: "TOO_MANY_ATTEMPTS" });

  const user = await WebsiteUser.findOne({ email, status: "active" }).select("+passwordReset.hash +passwordReset.expiresAt +passwordReset.sentAt");
  const validCode = user?.passwordReset?.hash
    && user.passwordReset.expiresAt > new Date()
    && safeHashMatch(user.passwordReset.hash, resetHash(user.id, code));
  if (!validCode) {
    attempts.fail(key);
    return fail(res, 400, "That code is incorrect or has expired", { code: "INVALID_RESET_CODE" });
  }

  attempts.clear(key);
  const resetToken = jwt.sign({
    sub: user.id,
    email: user.email,
    rst: user.passwordReset.sentAt.getTime(),
    aud: "website-password-reset",
  }, websiteJwtSecret(), { expiresIn: `${RESET_MINUTES}m` });
  return ok(res, "Reset code verified", { resetToken, expiresInMinutes: RESET_MINUTES });
};

export const resetPassword = async (req, res) => {
  const resetToken = String(req.body.resetToken || "");
  const newPassword = String(req.body.newPassword || "");
  if (!resetToken) return fail(res, 401, "Verify your reset code first", { code: "RESET_VERIFICATION_REQUIRED" });
  if (newPassword.length < 8 || !/[a-z]/.test(newPassword) || !/[A-Z]/.test(newPassword) || !/\d/.test(newPassword)) {
    return invalid(res, [{ field: "newPassword", message: "Use at least 8 characters with uppercase, lowercase and a number" }]);
  }

  let verified;
  try {
    verified = jwt.verify(resetToken, websiteJwtSecret(), { audience: "website-password-reset" });
  } catch {
    return fail(res, 401, "Reset verification has expired. Request and verify a new code.", { code: "RESET_VERIFICATION_EXPIRED" });
  }
  const user = await WebsiteUser.findOne({ _id: verified.sub, email: normEmail(verified.email), status: "active" })
    .select("+password +passwordReset.hash +passwordReset.expiresAt +passwordReset.sentAt");
  const sameResetRequest = user?.passwordReset?.hash
    && user.passwordReset.expiresAt > new Date()
    && user.passwordReset.sentAt?.getTime() === Number(verified.rst);
  if (!sameResetRequest) {
    return fail(res, 401, "Reset verification is no longer valid. Request a new code.", { code: "RESET_VERIFICATION_EXPIRED" });
  }

  user.password = newPassword;
  user.passwordChangedAt = new Date();
  user.passwordReset = { hash: null, expiresAt: null, sentAt: null };
  await user.save();
  await WebsiteSession.updateMany({ userId: user._id, revokedAt: null }, { revokedAt: new Date() });
  return ok(res, "Password reset successfully. Please sign in again.");
};

export const me = async (req, res) => ok(res, "Website session is valid", { user: publicUser(req.websiteUser) });

export const logout = async (req, res) => {
  await WebsiteSession.updateOne({ _id: req.websiteSessionId }, { revokedAt: new Date() });
  return ok(res, "Signed out successfully");
};
