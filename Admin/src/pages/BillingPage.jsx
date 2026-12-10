import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Download, ExternalLink, FileDown, Receipt, RefreshCw, SlidersHorizontal, X } from "lucide-react";
import { C } from "../constants/theme.js";
import { Card, SectionHeader, EmptyState } from "../components/common/Card.jsx";
import { Btn } from "../components/common/Button.jsx";
import { StatusBadge } from "../components/common/Badge.jsx";
import { Input, SearchBox, ThemedFilterSelect } from "../components/common/FormControls.jsx";
import { useAdmin } from "../store/useAdmin.js";
import { exportBillingInvoicesApi, fetchBillingInvoicesApi, syncBillingInvoicesApi } from "../services/billingService.js";

const EMPTY_DATA = {
  invoices: [],
  summary: { currency: "USD", invoiceCount: 0, collected: 0, outstanding: 0, failed: 0, paidCount: 0, openCount: 0, failedCount: 0, byCurrency: {} },
  filters: { clients: [], currencies: [] },
  pagination: { page: 1, pages: 1, total: 0, limit: 20 },
};

const INITIAL_FILTERS = {
  search: "", clientId: "all", status: "all", range: "current_month", from: "", to: "",
  reason: "all", currency: "all", amountMin: "", amountMax: "", sort: "newest",
};

const reasonLabel = (value) => ({
  subscription_create: "New subscription",
  subscription_cycle: "Subscription renewal",
  subscription_update: "Subscription update",
  subscription_threshold: "Usage threshold",
  automatic_pending_invoice_item_invoice: "Pending invoice items",
  quote_accept: "Accepted quote",
  manual: "Manual invoice",
  subscription: "Subscription",
}[value] || (value ? value.replaceAll("_", " ") : "—"));

const formatMoney = (value, currency = "USD") => new Intl.NumberFormat("en-US", {
  style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits: 2,
}).format(Number(value) || 0);

const formatDate = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "2-digit" }).format(date);
};

function MetricCard({ label, value, sub, danger = false }) {
  return (
    <Card>
      <div className="font-sans text-[11.5px] font-bold uppercase" style={{ color: C.textMute }}>{label}</div>
      <div className="mt-2 font-sans text-[24px] font-extrabold" style={{ color: danger ? C.danger : C.text }}>{value}</div>
      {sub && <div className="mt-1 font-sans text-[11.5px]" style={{ color: C.textFaint }}>{sub}</div>}
    </Card>
  );
}

export default function BillingPage() {
  const { push, setInvoices } = useAdmin();
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [data, setData] = useState(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const requestFilters = useMemo(() => ({ ...filters, page, limit: 20 }), [filters, page]);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const result = await fetchBillingInvoicesApi(requestFilters);
      const next = { ...EMPTY_DATA, ...result };
      setData(next);
      setInvoices(next.invoices);
    } catch (error) {
      push(error.message || "Billing data could not be loaded", "danger");
    } finally {
      setLoading(false);
    }
  }, [push, requestFilters, setInvoices]);

  useEffect(() => {
    const timer = setTimeout(loadInvoices, filters.search ? 250 : 0);
    return () => clearTimeout(timer);
  }, [loadInvoices, filters.search, reloadKey]);

  const setFilter = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  };

  const clearFilters = () => {
    setFilters(INITIAL_FILTERS);
    setPage(1);
    setAdvanced(false);
  };

  const syncStripe = async () => {
    setSyncing(true);
    try {
      const result = await syncBillingInvoicesApi();
      push(`Stripe sync complete: ${result.synced} mapped invoice${result.synced === 1 ? "" : "s"}`);
      setReloadKey((value) => value + 1);
    } catch (error) {
      push(error.message || "Stripe invoices could not be synchronized", "danger");
    } finally {
      setSyncing(false);
    }
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      await exportBillingInvoicesApi(filters);
      push("Filtered invoice CSV exported");
    } catch (error) {
      push(error.message || "Invoice export failed", "danger");
    } finally {
      setExporting(false);
    }
  };

  const summary = data.summary || EMPTY_DATA.summary;
  const multipleCurrencies = Object.keys(summary.byCurrency || {}).length > 1 && filters.currency === "all";
  const moneyValue = (value) => multipleCurrencies ? "Multiple" : formatMoney(value, summary.currency || "USD");

  return (
    <div>
      <SectionHeader
        title="Billing"
        subtitle="Super Admin invoice oversight across all MorlyIQ client accounts"
        action={<><Btn icon={RefreshCw} variant="outline" onClick={syncStripe} disabled={syncing || loading}>{syncing ? "Syncing…" : "Sync Stripe"}</Btn><Btn icon={Download} variant="outline" onClick={exportCsv} disabled={exporting || loading}>{exporting ? "Exporting…" : "Export CSV"}</Btn></>}
      />

      <div className="mb-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Collected" value={moneyValue(summary.collected)} sub={`${summary.paidCount || 0} paid invoice${summary.paidCount === 1 ? "" : "s"}`} />
        <MetricCard label="Outstanding" value={moneyValue(summary.outstanding)} sub={`${summary.openCount || 0} open invoice${summary.openCount === 1 ? "" : "s"}`} />
        <MetricCard label="Uncollectible" value={moneyValue(summary.failed)} sub={`${summary.failedCount || 0} failed invoice${summary.failedCount === 1 ? "" : "s"}`} danger />
        <MetricCard label="Invoices" value={(summary.invoiceCount || 0).toLocaleString()} sub="Matching current filters" />
      </div>

      <Card style={{ padding: 14, marginBottom: 16 }}>
        <div className="flex flex-wrap items-center gap-2.5">
          <SearchBox value={filters.search} onChange={(value) => setFilter("search", value)} placeholder="Search invoice or client…" style={{ width: 260, maxWidth: "100%" }} />
          <ThemedFilterSelect ariaLabel="Filter invoices by client" value={filters.clientId} onChange={(event) => setFilter("clientId", event.target.value)} style={{ width: 210 }}>
            <option value="all">All clients</option>{data.filters.clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
          </ThemedFilterSelect>
          <ThemedFilterSelect ariaLabel="Filter invoices by status" value={filters.status} onChange={(event) => setFilter("status", event.target.value)} style={{ width: 155 }}>
            <option value="all">All statuses</option><option value="paid">Paid</option><option value="open">Open</option><option value="draft">Draft</option><option value="uncollectible">Uncollectible</option><option value="void">Void</option>
          </ThemedFilterSelect>
          <ThemedFilterSelect ariaLabel="Filter invoices by date" value={filters.range} onChange={(event) => setFilter("range", event.target.value)} style={{ width: 170 }}>
            <option value="current_month">Current month</option><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option><option value="365d">Last 12 months</option><option value="all">All time</option><option value="custom">Custom dates</option>
          </ThemedFilterSelect>
          <ThemedFilterSelect ariaLabel="Sort invoices" value={filters.sort} onChange={(event) => setFilter("sort", event.target.value)} style={{ width: 165 }} menuAlign="right">
            <option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="amount_high">Amount: high to low</option><option value="amount_low">Amount: low to high</option>
          </ThemedFilterSelect>
          <Btn icon={SlidersHorizontal} variant={advanced ? "primary" : "outline"} size="sm" onClick={() => setAdvanced((value) => !value)}>Advanced</Btn>
        </div>

        {advanced && (
          <div className="mt-3 flex flex-wrap items-end gap-2.5 border-t pt-3" style={{ borderColor: C.border }}>
            <ThemedFilterSelect ariaLabel="Filter by billing reason" value={filters.reason} onChange={(event) => setFilter("reason", event.target.value)} style={{ width: 205 }}>
              <option value="all">All billing reasons</option><option value="subscription_create">New subscription</option><option value="subscription_cycle">Subscription renewal</option><option value="subscription_update">Subscription update</option><option value="manual">Manual invoice</option><option value="quote_accept">Accepted quote</option>
            </ThemedFilterSelect>
            <ThemedFilterSelect ariaLabel="Filter by currency" value={filters.currency} onChange={(event) => setFilter("currency", event.target.value)} style={{ width: 135 }}>
              <option value="all">All currencies</option>{data.filters.currencies.map((currency) => <option key={currency} value={currency.toLowerCase()}>{currency}</option>)}
            </ThemedFilterSelect>
            <Input type="number" min="0" step="0.01" value={filters.amountMin} onChange={(event) => setFilter("amountMin", event.target.value)} placeholder="Min amount" aria-label="Minimum invoice amount" style={{ width: 125, height: 34, padding: "7px 10px" }} />
            <Input type="number" min="0" step="0.01" value={filters.amountMax} onChange={(event) => setFilter("amountMax", event.target.value)} placeholder="Max amount" aria-label="Maximum invoice amount" style={{ width: 125, height: 34, padding: "7px 10px" }} />
            {filters.range === "custom" && <><Input type="date" value={filters.from} onChange={(event) => setFilter("from", event.target.value)} aria-label="Invoices from date" style={{ width: 150, height: 34, padding: "7px 10px" }} /><Input type="date" value={filters.to} onChange={(event) => setFilter("to", event.target.value)} aria-label="Invoices to date" style={{ width: 150, height: 34, padding: "7px 10px" }} /></>}
            <Btn icon={X} variant="ghost" size="sm" onClick={clearFilters}>Clear filters</Btn>
          </div>
        )}
      </Card>

      <Card noPad className="overflow-x-auto">
        <div className="min-w-[1040px] grid grid-cols-[1.05fr_1.35fr_0.9fr_0.8fr_1fr_1.05fr_0.85fr_120px] p-[11px_16px] uppercase font-bold text-xs" style={{ background: C.blueSoft2, color: C.textMute, fontFamily: "Inter, sans-serif" }}>
          <div>Invoice</div><div>Client</div><div>Amount</div><div>Due</div><div>Date</div><div>Reason</div><div>Status</div><div>Actions</div>
        </div>
        {loading && <EmptyState icon={RefreshCw} text="Loading real invoice data…" />}
        {!loading && data.invoices.length === 0 && <EmptyState icon={Receipt} text="No invoices match the selected filters." />}
        {!loading && data.invoices.map((invoice) => (
          <div key={invoice.id} className="min-w-[1040px] grid grid-cols-[1.05fr_1.35fr_0.9fr_0.8fr_1fr_1.05fr_0.85fr_120px] items-center p-[11px_16px] border-t text-[12.5px]" style={{ borderColor: C.border, fontFamily: "Inter, sans-serif" }}>
            <div className="min-w-0 pr-3"><div className="truncate font-mono font-semibold" style={{ color: C.navy }}>#{invoice.number}</div><div className="truncate text-[10.5px]" style={{ color: C.textFaint }}>{invoice.livemode ? "Live" : "Test"}</div></div>
            <div className="min-w-0 pr-3"><div className="truncate font-semibold" style={{ color: C.text }}>{invoice.client?.name || "Unmapped client"}</div><div className="truncate text-[10.5px]" style={{ color: C.textFaint }}>{invoice.client?.email || "—"}</div></div>
            <div className="font-mono" style={{ color: C.text }}>{formatMoney(invoice.amount, invoice.currency)}</div>
            <div className="font-mono" style={{ color: invoice.amountDue > 0 ? C.danger : C.textFaint }}>{formatMoney(invoice.amountDue, invoice.currency)}</div>
            <div style={{ color: C.textMute }}>{formatDate(invoice.date)}</div>
            <div className="capitalize" style={{ color: C.textMute }}>{reasonLabel(invoice.billingReason)}</div>
            <div><StatusBadge status={invoice.status} /></div>
            <div className="flex gap-1.5"><Btn size="sm" variant="outline" icon={ExternalLink} disabled={!invoice.hostedInvoiceUrl} title="Open Stripe hosted invoice" onClick={() => window.open(invoice.hostedInvoiceUrl, "_blank", "noopener,noreferrer")}>View</Btn><Btn size="sm" variant="ghost" icon={FileDown} disabled={!invoice.invoicePdf} title="Download Stripe invoice PDF" onClick={() => window.open(invoice.invoicePdf, "_blank", "noopener,noreferrer")} /></div>
          </div>
        ))}
      </Card>

      {!loading && data.pagination.total > 0 && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 font-sans text-[12px]" style={{ color: C.textFaint }}>
          <span>{data.pagination.total} invoice{data.pagination.total === 1 ? "" : "s"} · Page {data.pagination.page} of {data.pagination.pages}</span>
          <div className="flex gap-2"><Btn variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((value) => Math.max(value - 1, 1))}>Previous</Btn><Btn variant="outline" size="sm" disabled={page >= data.pagination.pages} onClick={() => setPage((value) => value + 1)}>Next</Btn></div>
        </div>
      )}
    </div>
  );
}
