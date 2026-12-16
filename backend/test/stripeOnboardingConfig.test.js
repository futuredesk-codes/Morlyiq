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
import { createOnboardingCheckout } from "../src/services/billing/onboardingCheckoutService.js";
import { resumeClientOnboarding } from "../src/services/client/clientProvisioningService.js";
import { Client } from "../src/models/Client.js";
import { ClientInvitation } from "../src/models/client/ClientInvitation.js";
import { markInvoicePaid } from "../src/services/client/onboardingService.js";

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

test("direct website checkout rejects plans that are not subscription-ready", async () => {
  await assert.rejects(
    createOnboardingCheckout({
      invitation: { status: "invited" },
      client: {},
      plan: { price: null, period: "12 months" },
      token: "test-token",
      couponCode: "",
    }),
    (error) => error.code === "PLAN_NOT_CHECKOUT_READY" && error.status === 422
  );
});

test("pending website checkout can refresh its onboarding details instead of conflicting", async () => {
  const originalFindClient = Client.findById;
  const originalFindInvitation = ClientInvitation.findOne;
  const client = {
    _id: "client_pending",
    billing: { paymentStatus: "pending" },
    save: async () => {},
  };
  const invitation = {
    status: "checkout_open",
    save: async () => {},
  };
  const owner = {
    _id: "owner_pending",
    tenantId: "client_pending",
    status: "invited",
    save: async () => {},
  };
  Client.findById = async () => client;
  ClientInvitation.findOne = async () => invitation;

  try {
    const result = await resumeClientOnboarding({
      owner,
      name: "Updated Dental",
      ownerName: "Updated Owner",
      email: "pending@example.com",
      clinics: 4,
      plan: { key: "growth", price: 399, features: ["eligibility"] },
    });
    assert.equal(result.resumed, true);
    assert.equal(client.name, "Updated Dental");
    assert.equal(client.clinics, 4);
    assert.equal(client.planId, "growth");
    assert.equal(invitation.status, "invited");
    assert.ok(result.token);
  } finally {
    Client.findById = originalFindClient;
    ClientInvitation.findOne = originalFindInvitation;
  }
});

test("paid Client Panel account still conflicts with website checkout", async () => {
  const originalFindClient = Client.findById;
  const originalFindInvitation = ClientInvitation.findOne;
  Client.findById = async () => ({ _id: "client_paid", billing: { paymentStatus: "paid" } });
  ClientInvitation.findOne = async () => ({ status: "paid" });
  try {
    await assert.rejects(
      resumeClientOnboarding({
        owner: { tenantId: "client_paid", status: "invited" },
        name: "Paid Dental",
        ownerName: "Paid Owner",
        email: "paid@example.com",
        clinics: 1,
        plan: { key: "starter", price: 149, features: [] },
      }),
      (error) => error.code === "EMAIL_ALREADY_REGISTERED" && error.status === 409
    );
  } finally {
    Client.findById = originalFindClient;
    ClientInvitation.findOne = originalFindInvitation;
  }
});

test("a paid Stripe invoice repairs a missed website checkout reconciliation", async () => {
  const originalFindInvitation = ClientInvitation.findOne;
  const originalClaimRedemption = ClientInvitation.findOneAndUpdate;
  const originalUpdateClient = Client.updateOne;
  let clientUpdate;
  const invitation = {
    _id: "invitation_paid",
    clientId: "client_paid_invoice",
    status: "checkout_open",
    stripeCheckoutSessionId: "cs_test_paid",
    stripeCustomerId: "",
    stripeSubscriptionId: "",
    paidAt: null,
    expiresAt: new Date(Date.now() + 7 * 86400000),
    save: async () => {},
  };

  ClientInvitation.findOne = async () => invitation;
  ClientInvitation.findOneAndUpdate = () => ({
    select: () => ({ lean: async () => null }),
  });
  Client.updateOne = async (filter, update) => {
    clientUpdate = { filter, update };
  };

  try {
    const result = await markInvoicePaid({
      id: "in_paid",
      status: "paid",
      paid: true,
      customer: "cus_paid",
      subscription: "sub_paid",
      metadata: { clientId: "client_paid_invoice", invitationId: "invitation_paid" },
      status_transitions: { paid_at: 1_800_000_000 },
    });
    assert.equal(result, invitation);
    assert.equal(invitation.status, "paid");
    assert.equal(invitation.stripeCustomerId, "cus_paid");
    assert.equal(invitation.stripeSubscriptionId, "sub_paid");
    assert.equal(clientUpdate.filter._id, "client_paid_invoice");
    assert.equal(clientUpdate.update.$set["billing.paymentStatus"], "paid");
  } finally {
    ClientInvitation.findOne = originalFindInvitation;
    ClientInvitation.findOneAndUpdate = originalClaimRedemption;
    Client.updateOne = originalUpdateClient;
  }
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

