import Stripe from "stripe";

let stripeClient;

const configurationError = (message, code) => {
  const error = new Error(message);
  error.code = code;
  return error;
};

export const stripeTestModeOnly = () => process.env.STRIPE_TEST_MODE_ONLY !== "false";

export function getStripeWebhookSecret() {
  const secret = String(process.env.STRIPE_WEBHOOK_SECRET || "").trim();
  if (!secret) {
    throw configurationError(
      "Stripe webhook is not configured. Add STRIPE_WEBHOOK_SECRET to the backend environment.",
      "STRIPE_WEBHOOK_NOT_CONFIGURED"
    );
  }
  if (!/^whsec_.{12,}$/.test(secret)) {
    throw configurationError(
      "Stripe webhook signing secret is invalid. Copy the complete whsec_ value from the Stripe destination.",
      "STRIPE_WEBHOOK_SECRET_INVALID"
    );
  }
  return secret;
}

export function getClientAppBaseUrl() {
  const configured = String(process.env.CLIENT_APP_BASE_URL || "http://localhost:5173").trim();
  let url;
  try {
    url = new URL(configured);
  } catch {
    throw configurationError(
      "CLIENT_APP_BASE_URL must be a valid Client Panel URL.",
      "CLIENT_APP_URL_INVALID"
    );
  }
  if (!["http:", "https:"].includes(url.protocol)) {
    throw configurationError(
      "CLIENT_APP_BASE_URL must use http or https.",
      "CLIENT_APP_URL_INVALID"
    );
  }
  if (process.env.NODE_ENV === "production" && ["localhost", "127.0.0.1"].includes(url.hostname)) {
    throw configurationError(
      "Production invitations require a public CLIENT_APP_BASE_URL.",
      "CLIENT_APP_URL_LOCAL_IN_PRODUCTION"
    );
  }
  url.search = "";
  url.hash = "";
  url.pathname = url.pathname.replace(/\/login\/?$/i, "").replace(/\/$/, "");
  return url.toString().replace(/\/$/, "");
}

export function getStripe() {
  const key = String(process.env.STRIPE_SECRET_KEY || "").trim();
  if (!key) {
    throw configurationError(
      "Stripe is not configured. Add STRIPE_SECRET_KEY to the backend environment.",
      "STRIPE_NOT_CONFIGURED"
    );
  }
  if (stripeTestModeOnly() && !key.startsWith("sk_test_")) {
    throw configurationError(
      "Test-only checkout requires a Stripe test secret key (sk_test_...).",
      "STRIPE_TEST_KEY_REQUIRED"
    );
  }
  if (key.length < 20) {
    throw configurationError(
      "Stripe secret key is incomplete. Copy the complete key from Stripe API keys.",
      "STRIPE_SECRET_KEY_INVALID"
    );
  }
  stripeClient ||= new Stripe(key);
  return stripeClient;
}

export function assertStripeOnboardingReady() {
  const stripe = getStripe();
  getStripeWebhookSecret();
  const clientAppBaseUrl = getClientAppBaseUrl();
  return { stripe, clientAppBaseUrl };
}

export function recurringFromPeriod(period) {
  const match = String(period || "").trim().match(/^(\d+)\s+(day|week|month|year)s?$/i);
  if (!match) return null;
  return { interval: match[2].toLowerCase(), interval_count: Number(match[1]) };
}

export function stripeId(value) {
  return typeof value === "string" ? value : value?.id || "";
}
