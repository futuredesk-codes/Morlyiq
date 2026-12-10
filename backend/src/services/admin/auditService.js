import { AuditLog } from "../../models/admin/AuditLog.js";
import { Client } from "../../models/Client.js";
import { getPlatformSettings } from "./platformSettingsService.js";

export const recordAdminAudit = async ({
  user = null,
  roleName = "",
  actorEmail = "",
  actorName = "",
  clientName = "",
  action,
  target = "",
  level = "info",
  source = "admin_console",
  req,
}) => {
  const resolvedRole = roleName || user?.role || "Unknown";
  const requestedClient = String(clientName || "").trim();
  let client = requestedClient && requestedClient !== "—" && requestedClient !== "-"
    ? await Client.findOne({ name: requestedClient }).select("name").lean()
    : null;

  if (!client && user && resolvedRole !== "Super Admin" && user.client) {
    client = await Client.findOne({ name: user.client }).select("name").lean();
  }

  return AuditLog.create({
    actorId: user?._id || null,
    actorName: user?.name || actorName || actorEmail || "Unknown actor",
    actorEmail: user?.email || actorEmail || "unknown@local.invalid",
    actorRole: resolvedRole,
    clientId: client?._id || null,
    clientName: client?.name || "",
    action,
    target,
    level,
    source,
    ipAddress: req?.ip || req?.socket?.remoteAddress || "",
    userAgent: req?.get?.("user-agent") || "",
  });
};

export const recordAdminAuditSafely = async (entry) => {
  try {
    return await recordAdminAudit(entry);
  } catch (error) {
    console.error(`[Admin Audit] ${entry.action || "event"} could not be recorded: ${error.message}`);
    return null;
  }
};

export const recordFailedAuthorizationSafely = async ({ req, payload = {} }) => {
  try {
    const settings = await getPlatformSettings();
    if (settings.security?.logFailedAuthorizationAttempts === false) return null;

    const adminUser = req.adminUser || null;
    const clientUser = req.user || null;
    const tenant = clientUser?.tenantId || null;
    const path = String(req.originalUrl || req.url || "").split("?")[0];
    const code = String(payload.code || "FORBIDDEN");
    const message = String(payload.message || "Authorization was denied");
    const clientRole = req.clinicRole
      || clientUser?.memberships?.find((membership) => membership.active !== false)?.role
      || "Client User";

    return await recordAdminAudit({
      user: adminUser,
      roleName: adminUser ? (req.adminRole?.roleName || adminUser.role) : clientRole,
      actorName: clientUser?.name || "Unknown actor",
      actorEmail: clientUser?.email || "unknown@local.invalid",
      clientName: tenant?.name || "",
      action: "Failed authorization attempt",
      target: `${req.method || "REQUEST"} ${path} — ${code}: ${message}`,
      level: "error",
      source: adminUser ? "admin_authorization" : "client_authorization",
      req,
    });
  } catch (error) {
    console.error(`[Authorization Audit] Denied request could not be recorded: ${error.message}`);
    return null;
  }
};
