const configuredApiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");

function apiBase() {
  if (!configuredApiBase) throw new Error("NEXT_PUBLIC_API_URL is not configured");
  return configuredApiBase;
}

async function request(path, options = {}) {
  let response;
  try {
    const multipart = typeof FormData !== "undefined" && options.body instanceof FormData;
    response = await fetch(`${apiBase()}/website${path}`, {
      ...options,
      headers: { ...(!multipart ? { "Content-Type": "application/json" } : {}), ...options.headers },
    });
  } catch {
    throw new Error("Cannot reach the MorlyIQ server. Please try again.");
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success === false) {
    const error = new Error(payload.message || "Request failed. Please try again.");
    error.code = payload.code || "REQUEST_FAILED";
    error.fields = Object.fromEntries((payload.errors || []).map((item) => [item.field, item.message]));
    throw error;
  }
  return payload.data;
}

export const submitDemoRequest = (details) =>
  request("/demo-requests", { method: "POST", body: JSON.stringify(details) });

export const fetchPublishedJobs = () => request("/careers/jobs", { method: "GET", cache: "no-store" });

export const fetchPublicPlans = () => request("/plans", { method: "GET", cache: "no-store" });

export const validatePlanCoupon = (planId, code) => request("/plans/coupon", {
  method: "POST",
  body: JSON.stringify({ planId, code }),
});

export const startPlanCheckout = (details, token) => request("/plans/checkout", {
  method: "POST",
  body: JSON.stringify(details),
  headers: token ? { Authorization: `Bearer ${token}` } : undefined,
});

export const submitJobApplication = (details, resume) => {
  const form = new FormData();
  Object.entries(details).forEach(([key, value]) => form.append(key, value ?? ""));
  form.append("resume", resume);
  return request("/careers/applications", { method: "POST", body: form });
};
