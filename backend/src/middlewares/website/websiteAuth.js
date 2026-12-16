import jwt from "jsonwebtoken";
import { WebsiteUser } from "../../models/website/WebsiteUser.js";
import { WebsiteSession } from "../../models/website/WebsiteSession.js";
import { fail } from "../../utils/client/apiResponse.js";

export const websiteJwtSecret = () =>
  process.env.WEBSITE_JWT_SECRET || process.env.JWT_SECRET || "dev-only-change-me";

export const signWebsiteToken = (user, sessionId) =>
  jwt.sign({ sub: user.id, sid: String(sessionId), aud: "website" }, websiteJwtSecret(), {
    expiresIn: process.env.WEBSITE_JWT_EXPIRES_IN || process.env.JWT_EXPIRES_IN || "8h",
  });

export const protectWebsite = async (req, res, next) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return fail(res, 401, "Authentication required", { code: "UNAUTHENTICATED" });
  try {
    const { sub, sid } = jwt.verify(token, websiteJwtSecret(), { audience: "website" });
    const session = sid && await WebsiteSession.findOne({
      _id: sid,
      userId: sub,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    });
    if (!session) return fail(res, 401, "Session expired or signed out", { code: "SESSION_EXPIRED" });
    const user = await WebsiteUser.findById(sub);
    if (!user || user.status !== "active") {
      return fail(res, 401, "Account unavailable", { code: "ACCOUNT_UNAVAILABLE" });
    }
    req.websiteUser = user;
    req.websiteSessionId = session.id;
    next();
  } catch {
    return fail(res, 401, "Invalid or expired token", { code: "INVALID_TOKEN" });
  }
};
