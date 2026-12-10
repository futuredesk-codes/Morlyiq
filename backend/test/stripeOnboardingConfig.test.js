import assert from "node:assert/strict";
import test from "node:test";
import {
  assertStripeOnboardingReady,
  getClientAppBaseUrl,
  getStripeWebhookSecret,
  recurringFromPeriod,
} from "../src/services/billing/stripeService.js";
import { couponFingerprint, couponValidationError, normalizeCouponCode } from "../src/services/billing/couponService.js";
import { syncClientInvoices } from "../src/services/billing/invoiceService.js";
import { BillingInvoice } from "../src/models/client/BillingInvoice.js";
import { authorizeAccountRoles } from "../src/middlewares/client/auth/clientAuth.js";
import { requireAdminRoles } from "../src/middlewares/admin/adminAuth.js";
import { paymentFailurePolicy } from "../src/services/admin/platformSettingsService.js";

const managedKeys = [
  "NODE_ENV",
  "CLIENT_APP_BASE_URL",
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "STRIPE_TEST_MODE_ONLY",
];

const original = Object.fromEntries(managedKeys.map((key) => [key, process.env[key]]));

const restore = () => {
  for (const key of managedKeys) {
    if (original[key] === undefined) delete process.env[key];
    else process.env[key] = original[key];
  }
};

test.afterEach(restore);
test.after(restore);

test("paid plan periods map to Stripe recurring intervals", () => {
  assert.deepEqual(recurringFromPeriod("3 months"), { interval: "month", interval_count: 3 });
  assert.deepEqual(recurringFromPeriod("1 year"), { interval: "year", interval_count: 1 });
  assert.equal(recurringFromPeriod("Monthly"), null);
});

test("incomplete webhook secrets are rejected before an invitation is created", () => {
  process.env.STRIPE_WEBHOOK_SECRET = "whsec_";
  assert.throws(
    () => getStripeWebhookSecret(),
    (error) => error.code === "STRIPE_WEBHOOK_SECRET_INVALID"
  );
});

test("production invitations cannot point to localhost", () => {
  process.env.NODE_ENV = "production";
  process.env.CLIENT_APP_BASE_URL = "http://localhost:5173";
  assert.throws(
    () => getClientAppBaseUrl(),
    (error) => error.code === "CLIENT_APP_URL_LOCAL_IN_PRODUCTION"
  );
});

test("complete test configuration is accepted and login suffix is normalized", () => {
  process.env.NODE_ENV = "production";
  process.env.STRIPE_TEST_MODE_ONLY = "true";
  process.env.STRIPE_SECRET_KEY = "sk_test_not_a_real_key_1234567890";
  process.env.STRIPE_WEBHOOK_SECRET = "whsec_not_a_real_secret_1234567890";
  process.env.CLIENT_APP_BASE_URL = "https://app.morlyiq.com/login";

  const config = assertStripeOnboardingReady();
  assert.ok(config.stripe);
  assert.equal(config.clientAppBaseUrl, "https://app.morlyiq.com");
});

test("checkout coupon codes are normalized and fingerprinted by discount terms", () => {
  const expiresAt = new Date("2027-01-31T23:59:59.999Z");
  assert.equal(normalizeCouponCode("  welcome20 "), "WELCOME20");
  assert.equal(couponFingerprint({ pct: 20, expiresAt }), `20:${expiresAt.getTime()}`);
});

test("checkout coupons must be active and unexpired", () => {
  const now = new Date("2026-12-10T12:00:00.000Z");
  assert.equal(couponValidationError({ active: true, pct: 10, expiresAt: new Date("2026-12-11T00:00:00.000Z") }, now), null);
  assert.equal(couponValidationError({ active: false, pct: 10, expiresAt: new Date("2026-12-11T00:00:00.000Z") }, now).code, "COUPON_INACTIVE");
  assert.equal(couponValidationError({ active: true, pct: 10, expiresAt: new Date("2026-12-09T00:00:00.000Z") }, now).code, "COUPON_EXPIRED");
});

test("invoice sync scopes Stripe history to the authenticated client's customer", async () => {
  const originalFindOneAndUpdate = BillingInvoice.findOneAndUpdate;
  const writes = [];
  let listParams;
  BillingInvoice.findOneAndUpdate = async (filter, update) => {
    writes.push({ filter, update });
    return { stripeInvoiceId: filter.stripeInvoiceId, ...update.$set };
  };

  try {
    const stripe = {
      invoices: {
        list: async (params) => {
          listParams = params;
          return {
            data: [{
              id: "in_test_1",
              customer: "cus_authenticated",
              number: "TEST-0001",
              status: "paid",
              currency: "usd",
              total: 14900,
              amount_paid: 14900,
              created: 1_700_000_000,
            }],
          };
        },
      },
    };

    await syncClientInvoices(stripe, {
      clientId: "client_authenticated",
      customerId: "cus_authenticated",
      limit: 24,
    });

    assert.deepEqual(listParams, { customer: "cus_authenticated", limit: 24 });
    assert.equal(writes.length, 1);
    assert.equal(writes[0].filter.stripeInvoiceId, "in_test_1");
    assert.equal(writes[0].update.$set.tenantId, "client_authenticated");
  } finally {
    BillingInvoice.findOneAndUpdate = originalFindOneAndUpdate;
  }
});

test("practice owner can access account billing before creating a clinic", () => {
  let allowed = false;
  const req = {
    user: {
      memberships: [{ clinicId: "*", role: "Owner", active: true }],
    },
  };
  const res = {
    status() { return this; },
    json() { return this; },
  };

  authorizeAccountRoles("Owner", "Manager", "Billing")(req, res, () => { allowed = true; });
  assert.equal(allowed, true);
});

test("admin billing role gate allows only Super Admin", () => {
  const middleware = requireAdminRoles("Super Admin");
  let managerStatus = 0;
  let managerNext = false;
  const managerResponse = {
    status(value) { managerStatus = value; return this; },
    json(value) { return value; },
  };
  middleware({ adminRole: { roleName: "Manager" } }, managerResponse, () => { managerNext = true; });
  assert.equal(managerStatus, 403);
  assert.equal(managerNext, false);

  let superAdminNext = false;
  middleware({ adminRole: { roleName: "Super Admin" } }, managerResponse, () => { superAdminNext = true; });
  assert.equal(superAdminNext, true);
});

test("payment failure policy suspends at the configured Stripe attempt threshold", () => {
  const settings = {
    billing: { autoSuspendOnFailedPayment: true, failedPaymentThreshold: 3 },
  };
  assert.deepEqual(paymentFailurePolicy(settings, 2), {
    enabled: true,
    threshold: 3,
    attempts: 2,
    shouldSuspend: false,
  });
  assert.equal(paymentFailurePolicy(settings, 3).shouldSuspend, true);
  assert.equal(paymentFailurePolicy(settings, 4).shouldSuspend, true);
});

test("disabled payment failure policy never auto-suspends a client", () => {
  const settings = {
    billing: { autoSuspendOnFailedPayment: false, failedPaymentThreshold: 3 },
  };
  assert.deepEqual(paymentFailurePolicy(settings, 5), {
    enabled: false,
    threshold: 3,
    attempts: 5,
    shouldSuspend: false,
  });
});

