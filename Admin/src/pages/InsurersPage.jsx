import React, { useEffect, useMemo, useState } from "react";
import { RefreshCw, Search, ShieldCheck } from "lucide-react";
import { C } from "../constants/theme.js";
import { Card, SectionHeader, EmptyState } from "../components/common/Card.jsx";
import { Btn } from "../components/common/Button.jsx";
import { StatusBadge } from "../components/common/Badge.jsx";
import { Input, Select } from "../components/common/FormControls.jsx";
import { useAdmin } from "../store/useAdmin.js";
import { createInsurerApi, fetchInsurersApi, updateInsurerStatusApi } from "../services/insurerService.js";

const eligibilityLabel = (value) => ({
  SUPPORTED: "Supported",
  ENROLLMENT_REQUIRED: "Enrollment required",
  NOT_SUPPORTED: "Not supported",
}[value] || String(value || "Unknown").replaceAll("_", " "));

export default function InsurersPage() {
  const { insurers, setInsurers, push } = useAdmin();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [updatingId, setUpdatingId] = useState("");
  const [search, setSearch] = useState("");
  const [connectionStatus, setConnectionStatus] = useState("all");

  const loadInsurers = async () => {
    setLoading(true);
    setLoadError("");
    try {
      setInsurers(await fetchInsurersApi());
    } catch (error) {
      setLoadError(error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInsurers();
  }, []);

  const updateStatus = async (insurer, status) => {
    if (status === insurer.configuredStatus) return;
    setUpdatingId(insurer.stediId);
    try {
      const updated = insurer.id
        ? await updateInsurerStatusApi(insurer.id, status)
        : await createInsurerApi({ stediId: insurer.stediId, status });
      setInsurers((current) => current.map((item) => (
        item.stediId === updated.stediId ? updated : item
      )));
      push(
        updated.status === "error"
          ? `${updated.name} is enabled, but its Stedi connection needs attention`
          : `${updated.name} is now ${updated.configuredStatus}`,
        updated.status === "error" ? "danger" : "success"
      );
    } catch (error) {
      push(error.message, "danger");
    } finally {
      setUpdatingId("");
    }
  };

  const visibleInsurers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return insurers.filter((insurer) => {
      const matchesStatus = connectionStatus === "all" || insurer.status === connectionStatus;
      const matchesSearch = !query || [
        insurer.name,
        insurer.primaryPayerId,
        insurer.stediId,
      ].some((value) => String(value || "").toLowerCase().includes(query));
      return matchesStatus && matchesSearch;
    });
  }, [insurers, search, connectionStatus]);

  return (
    <div>
      <SectionHeader
        title="Insurance Payers"
        subtitle="All dental payers synced from Stedi. Choose which ones are available across MorlyIQ."
        action={(
          <Btn variant="outline" icon={RefreshCw} onClick={loadInsurers} disabled={loading}>
            Refresh list
          </Btn>
        )}
      />

      {loadError && (
        <div
          className="mb-4 rounded-xl flex items-center justify-between gap-3 p-3"
          style={{ background: C.dangerSoft, color: C.danger, fontFamily: "Inter, sans-serif", fontSize: 13 }}
        >
          <span>{loadError}</span>
          <Btn size="sm" variant="outline" onClick={loadInsurers}>Try again</Btn>
        </div>
      )}

      <div
        className="mb-3"
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(320px, 1fr) 220px 140px",
          alignItems: "center",
          gap: 12,
        }}
      >
        <div className="relative min-w-0">
          <Search size={16} color={C.textFaint} className="absolute left-3 top-3 z-10" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search payer name, payer ID or directory ID..."
            aria-label="Search insurance payers"
            style={{ height: 40, paddingLeft: 36 }}
          />
        </div>
        <Select
          value={connectionStatus}
          onChange={(event) => setConnectionStatus(event.target.value)}
          aria-label="Filter by connection status"
          style={{ height: 40, padding: "9px 12px" }}
        >
          <option value="all">All connection statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="error">Error</option>
        </Select>
        <div
          className="h-10 flex items-center justify-end whitespace-nowrap text-xs font-semibold"
          style={{ color: C.textMute }}
        >
          {visibleInsurers.length} of {insurers.length} payers
        </div>
      </div>

      <Card noPad className="overflow-x-auto">
        <div
          className="min-w-[1050px] grid grid-cols-[1.7fr_0.8fr_1.05fr_1.1fr_0.65fr_1.25fr_1fr] p-[11px_16px] uppercase font-bold text-xs"
          style={{ background: C.blueSoft2, color: C.textMute, fontFamily: "Inter, sans-serif" }}
        >
          <div>Payer</div>
          <div>Payer ID</div>
          <div>Integration type</div>
          <div>Eligibility</div>
          <div>Clients</div>
          <div>Connection status</div>
          <div>Application access</div>
        </div>

        {loading && insurers.length === 0 && <EmptyState icon={RefreshCw} text="Loading payers from Stedi..." />}
        {!loading && insurers.length === 0 && !loadError && (
          <EmptyState icon={ShieldCheck} text="No dental payers were returned by Stedi." />
        )}
        {!loading && insurers.length > 0 && visibleInsurers.length === 0 && (
          <EmptyState icon={Search} text="No payers match the selected filters." />
        )}

        {visibleInsurers.map((insurer) => (
          <div
            key={insurer.stediId}
            className="min-w-[1050px] grid grid-cols-[1.7fr_0.8fr_1.05fr_1.1fr_0.65fr_1.25fr_1fr] items-center p-[13px_16px] border-t text-[13px]"
            style={{ borderColor: C.border, fontFamily: "Inter, sans-serif" }}
          >
            <div className="min-w-0 pr-4">
              <div className="truncate" style={{ fontWeight: 650, color: C.text }}>{insurer.name}</div>
              <div className="truncate text-[11.5px] mt-0.5" style={{ color: C.textFaint }}>
                Directory ID: {insurer.stediId}
              </div>
            </div>
            <div style={{ color: C.textMute }}>{insurer.primaryPayerId}</div>
            <div style={{ color: C.textMute }}>{insurer.type}</div>
            <div style={{ color: insurer.eligibilityCheck === "NOT_SUPPORTED" ? C.danger : C.textMute }}>
              {eligibilityLabel(insurer.eligibilityCheck)}
            </div>
            <div style={{ color: C.textMute }}>{insurer.clientsUsing}</div>
            <div className="pr-4">
              <StatusBadge status={insurer.status} />
              {insurer.statusReason && (
                <div
                  className="text-[11px] leading-4 mt-1.5"
                  style={{ color: insurer.status === "error" ? C.danger : C.textFaint }}
                >
                  {insurer.statusReason}
                </div>
              )}
            </div>
            <div>
              <Select
                value={insurer.configuredStatus}
                disabled={updatingId === insurer.stediId}
                onChange={(event) => updateStatus(insurer, event.target.value)}
                aria-label={`Application status for ${insurer.name}`}
                style={{ padding: "7px 9px", minWidth: 112 }}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Select>
            </div>
          </div>
        ))}
      </Card>

      <p className="mt-3 text-xs" style={{ color: C.textFaint, fontFamily: "Inter, sans-serif" }}>
        Active payers appear in new-patient and secondary-insurance dropdowns. Existing patient policies remain unchanged.
      </p>
    </div>
  );
}
