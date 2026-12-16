const configuredApiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
const SESSION_KEY = "morlyiq_website_session";

function requireApiBase() {
  if (!configuredApiBase) throw new Error("NEXT_PUBLIC_API_URL is not configured");
  return configuredApiBase;
}

async function request(path, { method = "POST", body, token } = {}) {
  let response;
  try {
    response = await fetch(`${requireApiBase()}/website${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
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

export function saveWebsiteSession(session) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function loadWebsiteSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY)) || null;
  } catch {
    return null;
  }
}

export function clearWebsiteSession() {
  localStorage.removeItem(SESSION_KEY);
}

export const login = (email, password) => request("/auth/login", { body: { email, password } });
export const register = (name, email, password) => request("/auth/register", { body: { name, email, password } });
export const forgotPassword = (email) => request("/auth/forgot-password", { body: { email } });
export const verifyResetCode = (email, code) => request("/auth/verify-reset-code", { body: { email, code } });
export const resetPassword = (resetToken, newPassword) => request("/auth/reset-password", { body: { resetToken, newPassword } });
export const getWebsiteAccount = (token) => request("/auth/me", { method: "GET", token });
export const logoutWebsiteAccount = (token) => request("/auth/logout", { token });
