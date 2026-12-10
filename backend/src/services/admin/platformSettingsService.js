import { PlatformSettings } from "../../models/admin/PlatformSettings.js";

export const getPlatformSettings = async () => {
  const existing = await PlatformSettings.findOne({ key: "global" });
  if (existing) return existing;
  try {
    return await PlatformSettings.findOneAndUpdate(
      { key: "global" }, { $setOnInsert: { key: "global" } },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
    );
  } catch (error) {
    if (error.code === 11000) return PlatformSettings.findOne({ key: "global" });
    throw error;
  }
};

export const publicPlatformSettings = (settings) => ({
  supportEmail: settings.supportEmail || "support@dentalverify.ai",
  trialLengthDays: settings.trialLengthDays ?? 14,
  verificationProvider: "stedi",
  maintenanceMode: settings.maintenanceMode === true,
  allowSignups: settings.allowSignups !== false,
});

export const paymentFailurePolicy = (settings, attemptCount) => {
  const configuredThreshold = Number(settings?.billing?.failedPaymentThreshold);
  const threshold = Number.isInteger(configuredThreshold)
    ? Math.min(Math.max(configuredThreshold, 1), 10)
    : 3;
  const attempts = Math.max(Math.trunc(Number(attemptCount) || 0), 0);
  const enabled = settings?.billing?.autoSuspendOnFailedPayment !== false;
  return {
    enabled,
    threshold,
    attempts,
    shouldSuspend: enabled && attempts >= threshold,
  };
};

export async function superAdminMfaRequired() {
  const settings = await getPlatformSettings();
  return Boolean(settings.security?.requireMfaForSuperAdmins);
}
