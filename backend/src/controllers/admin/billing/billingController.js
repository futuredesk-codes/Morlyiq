import mongoose from "mongoose";
import { BillingInvoice } from "../../../models/client/BillingInvoice.js";
import { Client } from "../../../models/Client.js";
import { getStripe } from "../../../services/billing/stripeService.js";
import { syncAllStripeInvoices } from "../../../services/billing/invoiceService.js";
import { recordAdminAuditSafely } from "../../../services/admin/auditService.js";

const STATUSES = new Set(["draft", "open", "paid", "uncollectible", "void"]);
const REASONS = new Set([
  "automatic_pending_invoice_item_invoice", "manual", "quote_accept", "subscription",
  "subscription_create", "subscription_cycle", "subscription_threshold", "subscription_update",
]);
const SORTS = {
  newest: { stripeCreatedAt: -1, createdAt: -1 },
  oldest: { stripeCreatedAt: 1, createdAt: 1 },
  amount_high: { total: -1, stripeCreatedAt: -1 },
  amount_low: { total: 1, stripeCreatedAt: -1 },
};

const escapeRegex = (value) => String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const validDate = (value, endOfDay = false) => {
  if (!value) return null;
  const date = new Date(`${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
};

const dateWindow = ({ range, from, to }) => {
  const now = new Date();
  if (range === "all") return {};
  if (range === "custom") {
    const start = validDate(from);
    const end = validDate(to, true);
    return { ...(start ? { $gte: start } : {}), ...(end ? { $lte: end } : {}) };
  }
  if (range === "current_month") {
    return { $gte: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)) };
  }
  const days = ["30d", "90d", "365d"].includes(range) ? Number.parseInt(range, 10) : 30;
  return { $gte: new Date(now.getTime() - days * 86400000) };
};

async function billingQuery(raw = {}) {
  const search = String(raw.search || "").trim().slice(0, 120);
  const clientId = String(raw.clientId || "").trim();
  const status = STATUSES.has(raw.status) ? raw.status : "";
  const reason = REASONS.has(raw.reason) ? raw.reason : "";
  const currency = /^[a-zA-Z]{3}$/.test(String(raw.currency || ""))
    ? String(raw.currency).toLowerCase()
    : "";
  const amountMinText = String(raw.amountMin ?? "").trim();
  const amountMaxText = String(raw.amountMax ?? "").trim();
  const amountMin = amountMinText === "" ? null : Number(amountMinText);
  const amountMax = amountMaxText === "" ? null : Number(amountMaxText);
  const clauses = [];

  if ((amountMinText && (!Number.isFinite(amountMin) || amountMin < 0))
    || (amountMaxText && (!Number.isFinite(amountMax) || amountMax < 0))) {
    return { error: "Invoice amounts must be valid positive numbers" };
  }
  if (amountMin !== null && amountMax !== null && amountMin > amountMax) {
    return { error: "Minimum amount cannot exceed maximum amount" };
  }
  if (raw.range === "custom") {
    const from = validDate(raw.from);
    const to = validDate(raw.to, true);
    if ((raw.from && !from) || (raw.to && !to)) return { error: "Select valid custom dates" };
    if (from && to && from > to) return { error: "From date cannot be after the to date" };
  }

  if (clientId) {
    if (!mongoose.isValidObjectId(clientId)) return { error: "Select a valid client" };
    clauses.push({ tenantId: new mongoose.Types.ObjectId(clientId) });
  }
  if (status) clauses.push({ status });
  if (reason) clauses.push({ billingReason: reason });
  if (currency) clauses.push({ currency });
  if (amountMin !== null) clauses.push({ total: { $gte: Math.round(amountMin * 100) } });
  if (amountMax !== null) clauses.push({ total: { $lte: Math.round(amountMax * 100) } });

  const window = dateWindow(raw);
  if (Object.keys(window).length) {
    clauses.push({
      $or: [
        { stripeCreatedAt: window },
        { stripeCreatedAt: null, createdAt: window },
      ],
    });
  }

  if (search) {
    const matcher = new RegExp(escapeRegex(search), "i");
    const matchingClients = await Client.find({
      $or: [{ name: matcher }, { email: matcher }],
    }).select("_id").lean();
    clauses.push({
      $or: [
        { number: matcher },
        { stripeInvoiceId: matcher },
        { tenantId: { $in: matchingClients.map((client) => client._id) } },
      ],
    });
  }

  return { query: clauses.length ? { $and: clauses } : {}, status, reason, currency };
}

const invoiceRow = (invoice) => ({
  id: String(invoice._id),
  stripeInvoiceId: invoice.stripeInvoiceId,
  number: invoice.number || invoice.stripeInvoiceId,
  client: invoice.tenantId ? {
    id: String(invoice.tenantId._id),
    name: invoice.tenantId.name,
    email: invoice.tenantId.email,
    status: invoice.tenantId.status,
    paymentStatus: invoice.tenantId.billing?.paymentStatus || "",
  } : null,
  amount: Number(invoice.total || 0) / 100,
  amountPaid: Number(invoice.amountPaid || 0) / 100,
  amountDue: Number(invoice.amountDue || 0) / 100,
  currency: String(invoice.currency || "usd").toUpperCase(),
  status: invoice.status,
  billingReason: invoice.billingReason || "",
  date: invoice.stripeCreatedAt || invoice.createdAt,
  paidAt: invoice.paidAt,
  periodStart: invoice.periodStart,
  periodEnd: invoice.periodEnd,
  hostedInvoiceUrl: invoice.hostedInvoiceUrl || "",
  invoicePdf: invoice.invoicePdf || "",
  livemode: Boolean(invoice.livemode),
});

const summaryFromRows = (rows) => {
  const byCurrency = {};
  rows.forEach((row) => {
    const key = String(row._id || "usd").toUpperCase();
    byCurrency[key] = {
      currency: key,
      invoiceCount: row.invoiceCount,
      collected: row.collected / 100,
      outstanding: row.outstanding / 100,
      failed: row.failed / 100,
      paidCount: row.paidCount,
      openCount: row.openCount,
      failedCount: row.failedCount,
    };
  });
  const primaryCurrency = byCurrency.USD ? "USD" : Object.keys(byCurrency)[0] || "USD";
  return { byCurrency, primaryCurrency, ...(byCurrency[primaryCurrency] || {
    currency: primaryCurrency, invoiceCount: 0, collected: 0, outstanding: 0,
    failed: 0, paidCount: 0, openCount: 0, failedCount: 0,
  }) };
};

export const listBillingInvoices = async (req, res) => {
  const built = await billingQuery(req.query);
  if (built.error) return res.status(422).json({ success: false, code: "INVALID_FILTER", message: built.error });
  const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 20, 1), 100);
  const sort = SORTS[req.query.sort] || SORTS.newest;

  const [invoices, total, summaryRows, clients, currencies] = await Promise.all([
    BillingInvoice.find(built.query)
      .populate("tenantId", "name email status billing.paymentStatus")
      .sort(sort).skip((page - 1) * limit).limit(limit).lean(),
    BillingInvoice.countDocuments(built.query),
    BillingInvoice.aggregate([
      { $match: built.query },
      { $group: {
        _id: "$currency",
        invoiceCount: { $sum: 1 },
        collected: { $sum: { $cond: [{ $eq: ["$status", "paid"] }, "$amountPaid", 0] } },
        outstanding: { $sum: { $cond: [{ $eq: ["$status", "open"] }, "$amountDue", 0] } },
        failed: { $sum: { $cond: [{ $eq: ["$status", "uncollectible"] }, "$amountDue", 0] } },
        paidCount: { $sum: { $cond: [{ $eq: ["$status", "paid"] }, 1, 0] } },
        openCount: { $sum: { $cond: [{ $eq: ["$status", "open"] }, 1, 0] } },
        failedCount: { $sum: { $cond: [{ $eq: ["$status", "uncollectible"] }, 1, 0] } },
      } },
    ]),
    Client.find().select("name email").sort({ name: 1 }).lean(),
    BillingInvoice.distinct("currency"),
  ]);

  return res.status(200).json({ success: true, data: {
    invoices: invoices.map(invoiceRow),
    summary: summaryFromRows(summaryRows),
    filters: {
      clients: clients.map((client) => ({ id: String(client._id), name: client.name, email: client.email })),
      currencies: currencies.filter(Boolean).map((value) => String(value).toUpperCase()).sort(),
    },
    pagination: { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) },
    generatedAt: new Date().toISOString(),
  } });
};

export const syncBillingInvoices = async (req, res) => {
  try {
    const result = await syncAllStripeInvoices(getStripe(), { limit: 500 });
    await recordAdminAuditSafely({
      user: req.adminUser, roleName: req.adminRole?.roleName,
      action: "Stripe invoices synchronized",
      target: `${result.synced} mapped of ${result.seen} Stripe invoices`,
      level: "info", req,
    });
    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    return res.status(502).json({ success: false, code: error.code || "STRIPE_SYNC_FAILED", message: error.message || "Stripe invoices could not be synchronized" });
  }
};

const csvCell = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;

export const exportBillingInvoices = async (req, res) => {
  const built = await billingQuery(req.query);
  if (built.error) return res.status(422).json({ success: false, code: "INVALID_FILTER", message: built.error });
  const invoices = await BillingInvoice.find(built.query)
    .populate("tenantId", "name email")
    .sort(SORTS[req.query.sort] || SORTS.newest)
    .limit(5000).lean();
  const rows = [
    ["Invoice", "Stripe invoice ID", "Client", "Client email", "Amount", "Amount paid", "Amount due", "Currency", "Status", "Billing reason", "Created", "Paid at"],
    ...invoices.map((invoice) => {
      const row = invoiceRow(invoice);
      return [row.number, row.stripeInvoiceId, row.client?.name, row.client?.email, row.amount, row.amountPaid, row.amountDue, row.currency, row.status, row.billingReason, row.date?.toISOString?.() || row.date, row.paidAt?.toISOString?.() || row.paidAt];
    }),
  ];
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
  await recordAdminAuditSafely({
    user: req.adminUser, roleName: req.adminRole?.roleName,
    action: "Billing invoices exported", target: `${invoices.length} invoices`, level: "info", req,
  });
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="morlyiq-invoices-${new Date().toISOString().slice(0, 10)}.csv"`);
  return res.status(200).send(`\uFEFF${csv}`);
};
