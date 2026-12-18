import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight, ListFilter, Plus, RotateCcw, Search, Upload, Users } from "lucide-react";
import { StatusBadge } from "../components/common/Badge";
import { Btn } from "../components/common/Button";
import { Card } from "../components/common/Card";
import { Field, Input, Select, ThemedDatePicker, ThemedFilterSelect } from "../components/common/FormControls";
import { EmptyState, SectionHeader } from "../components/common/Feedback";
import { Modal } from "../components/common/Modal";
import { PatientImportModal } from "../components/patients/PatientImportModal";
import { fetchDentalPayersApi } from "../services/payerService";
import { fetchCdtCodesApi } from "../services/cdtService";
import { byAppointment, createPatientApi, importPatientsApi } from "../services/patientService";
import { useApp } from "../store/useApp";
import { usePatients } from "../store/usePatients";

const appointmentDateKey = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
};

function PatientRow({ p, onSelect }) {
  return (
    <div
      onClick={() => onSelect(p)}
      className="grid grid-cols-[1.4fr_1.2fr_1fr_0.9fr_24px] items-center px-4 py-[13px] border-b border-brand-border cursor-pointer font-sans text-[13.5px] hover:bg-slate-50/70 transition-colors"
    >
      <div className="font-medium text-brand-text">{p.name}</div>
      <div className="text-textMute">{p.payer}</div>
      <div className="text-textMute">{p.appt}</div>
      <div>
        <StatusBadge status={p.status} />
      </div>
      <ChevronRight size={16} className="text-textMute" />
    </div>
  );
}

function AddPatientModal({ saving, onClose, onAdd }) {
  const [name, setName] = useState("");
  const [dob, setDob] = useState("");
  const [payers, setPayers] = useState([]);
  const [payerStediId, setPayerStediId] = useState("");
  const [payerQuery, setPayerQuery] = useState("");
  const [payersLoading, setPayersLoading] = useState(true);
  const [payerError, setPayerError] = useState("");
  const [payerReload, setPayerReload] = useState(0);
  const [subscriberId, setSubscriberId] = useState("");
  const [groupNumber, setGroupNumber] = useState("");
  const [appointment, setAppointment] = useState("");
  const [cdtCodes, setCdtCodes] = useState([]);
  const [selectedCodes, setSelectedCodes] = useState([]);
  const [cdtQuery, setCdtQuery] = useState("");
  const [cdtLoading, setCdtLoading] = useState(true);
  const [cdtError, setCdtError] = useState("");
  const valid = name.trim() && dob && payerStediId && subscriberId.trim() && selectedCodes.length;
  const today = new Date();
  const maxDob = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

  useEffect(() => {
    let active = true;
    setPayersLoading(true);
    setPayerError("");
    fetchDentalPayersApi()
      .then((data) => {
        if (active) setPayers(data.payers || []);
      })
      .catch((error) => {
        if (active) setPayerError(error.message);
      })
      .finally(() => {
        if (active) setPayersLoading(false);
      });
    return () => { active = false; };
  }, [payerReload]);

  useEffect(() => {
    let active = true;
    setCdtLoading(true);
    setCdtError("");
    fetchCdtCodesApi()
      .then((rows) => {
        if (!active) return;
        setCdtCodes(rows || []);
        if (rows?.some((row) => row.code === "D0120")) setSelectedCodes(["D0120"]);
      })
      .catch((error) => { if (active) setCdtError(error.message); })
      .finally(() => { if (active) setCdtLoading(false); });
    return () => { active = false; };
  }, []);

  const filteredPayers = useMemo(() => {
    const query = payerQuery.trim().toLowerCase();
    const matches = query
      ? payers.filter((payer) =>
          payer.displayName.toLowerCase().includes(query)
          || payer.primaryPayerId.toLowerCase().includes(query)
          || payer.aliases?.some((alias) => alias.toLowerCase().includes(query))
        )
      : payers;
    return matches.slice(0, 150);
  }, [payerQuery, payers]);

  return (
    <Modal
      title="Add patient"
      onClose={onClose}
      footer={
        <>
          <Btn variant="outline" disabled={saving} onClick={onClose}>
            Cancel
          </Btn>
          <Btn
            disabled={saving || !valid}
            onClick={() => onAdd({
              name: name.trim(),
              dob,
              payerStediId,
              subscriberId: subscriberId.trim(),
              groupNumber: groupNumber.trim(),
              appointment: appointment ? new Date(appointment).toISOString() : null,
              codes: selectedCodes,
            })}
          >
            {saving ? "Adding..." : "Add patient"}
          </Btn>
        </>
      }
    >
      <Field label="Patient name *">
        <Input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Jordan Blake"
        />
      </Field>
      <Field label="Date of birth *">
        <Input type="date" max={maxDob} value={dob} onChange={(e) => setDob(e.target.value)} />
      </Field>
      <Field
        label="Insurance payer *"
        hint={payersLoading ? "Loading the Stedi dental payer directory..." : "Search by payer name or payer ID. Up to 150 matches are shown."}
      >
        <Input
          value={payerQuery}
          onChange={(event) => {
            setPayerQuery(event.target.value);
            setPayerStediId("");
          }}
          placeholder="Search payer name or ID..."
          disabled={payersLoading}
          className="mb-2"
        />
        <Select
          className="w-full"
          value={payerStediId}
          disabled={payersLoading || Boolean(payerError)}
          onChange={(event) => setPayerStediId(event.target.value)}
        >
          <option value="">{payersLoading ? "Loading payers..." : "Select insurance payer"}</option>
          {filteredPayers.map((payer) => (
            <option key={payer.stediId} value={payer.stediId}>
              {payer.displayName} — {payer.primaryPayerId}
            </option>
          ))}
        </Select>
        {payerError && (
          <div className="mt-2 flex items-center justify-between gap-2 text-[11.5px] text-brand-danger font-sans">
            <span>{payerError}</span>
            <Btn size="sm" variant="outline" onClick={() => setPayerReload((value) => value + 1)}>
              Retry
            </Btn>
          </div>
        )}
      </Field>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Subscriber ID / Member ID *">
          <Input
            value={subscriberId}
            onChange={(e) => setSubscriberId(e.target.value)}
            placeholder="e.g. ABC123456789"
          />
        </Field>
        <Field label="Group number (Group #)">
          <Input
            value={groupNumber}
            onChange={(e) => setGroupNumber(e.target.value)}
            placeholder="e.g. GRP-2048"
          />
        </Field>
      </div>
      <Field label="Appointment date & time" hint="Optional">
        <Input
          type="datetime-local"
          value={appointment}
          onChange={(e) => setAppointment(e.target.value)}
        />
      </Field>
      <Field label="Planned CDT procedures *" hint="Select up to 10 active procedures. These are checked with the payer for this visit.">
        <Input
          value={cdtQuery}
          onChange={(event) => setCdtQuery(event.target.value)}
          placeholder="Search CDT code or description..."
          disabled={cdtLoading}
        />
        {cdtError ? (
          <div className="mt-2 text-[11.5px] text-brand-danger">{cdtError}</div>
        ) : (
          <div className="mt-2 max-h-44 overflow-y-auto rounded-[9px] border border-brand-border bg-white">
            {cdtLoading ? (
              <div className="p-3 text-[12px] text-textMute">Loading active CDT catalogue...</div>
            ) : cdtCodes
              .filter((item) => `${item.code} ${item.description}`.toLowerCase().includes(cdtQuery.trim().toLowerCase()))
              .map((item) => {
                const checked = selectedCodes.includes(item.code);
                return (
                  <label key={item.id} className="flex cursor-pointer items-start gap-2 border-b border-brand-border px-3 py-2.5 last:border-b-0 hover:bg-blueSoft2/40">
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={checked}
                      disabled={!checked && selectedCodes.length >= 10}
                      onChange={() => setSelectedCodes((current) => checked ? current.filter((code) => code !== item.code) : [...current, item.code])}
                    />
                    <span className="font-sans text-[12px] text-textMute"><strong className="text-brand-text">{item.code}</strong> — {item.description}</span>
                  </label>
                );
              })}
          </div>
        )}
        <div className="mt-1 text-[11px] text-textFaint">{selectedCodes.length}/10 selected</div>
      </Field>
    </Modal>
  );
}

export default function PatientsPage() {
  const { patients, setPatients, clinics, clinicId, push } = useApp();
  const navigate = useNavigate();
  usePatients();

  const [query, setQuery] = useState("");
  const [appointmentDate, setAppointmentDate] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [payerFilter, setPayerFilter] = useState("all");
  const [importing, setImporting] = useState(false);
  const [adding, setAdding] = useState(false);
  const [creatingPatient, setCreatingPatient] = useState(false);

  const clinicPatients = useMemo(
    () => patients.filter((patient) => patient.clinicId === clinicId),
    [patients, clinicId]
  );

  const payerOptions = useMemo(
    () => [...new Set(clinicPatients.map((patient) => patient.payer).filter(Boolean))]
      .sort((first, second) => first.localeCompare(second)),
    [clinicPatients]
  );

  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return clinicPatients.filter((patient) => {
      const searchableValues = [
        patient.name,
        patient.payer,
        patient.subscriberId,
        patient.groupNumber,
        patient.dob,
      ];
      const matchesQuery = !normalizedQuery || searchableValues.some((value) =>
        String(value || "").toLowerCase().includes(normalizedQuery)
      );
      const matchesAppointment = !appointmentDate
        || appointmentDateKey(patient.appointment) === appointmentDate;
      const matchesStatus = statusFilter === "all" || patient.status === statusFilter;
      const matchesPayer = payerFilter === "all" || patient.payer === payerFilter;

      return matchesQuery && matchesAppointment && matchesStatus && matchesPayer;
    });
  }, [clinicPatients, query, appointmentDate, statusFilter, payerFilter]);

  const filtersActive = Boolean(
    query.trim() || appointmentDate || statusFilter !== "all" || payerFilter !== "all"
  );

  const clearFilters = () => {
    setQuery("");
    setAppointmentDate("");
    setStatusFilter("all");
    setPayerFilter("all");
  };

  async function addPatient(payload) {
    if (creatingPatient) return;
    setCreatingPatient(true);
    try {
      const added = await createPatientApi(clinicId, payload);
      setPatients((current) => [...current, added].sort(byAppointment));
      const clinicName = clinics.find((clinic) => clinic.id === clinicId)?.name || "this clinic";
      push(`${added.name} added to ${clinicName}`);
      setAdding(false);
    } catch (error) {
      push(error.message, "danger");
    } finally {
      setCreatingPatient(false);
    }
  }

  async function importPatients(rows) {
    try {
      const result = await importPatientsApi(clinicId, rows);
      setPatients((current) => [...current, ...(result.patients || [])].sort(byAppointment));
      const skipped = result.summary?.rejected || 0;
      push(
        `${result.summary?.imported || 0} patient${result.summary?.imported === 1 ? "" : "s"} imported${skipped ? `; ${skipped} skipped` : ""}`,
        result.summary?.imported ? "success" : "warn"
      );
      setImporting(false);
      return result;
    } catch (error) {
      push(error.message, "danger");
      throw error;
    }
  }

  return (
    <div>
      <SectionHeader
        title="Patients"
        subtitle={clinics.find((clinic) => clinic.id === clinicId)?.name || ""}
        action={
          <div className="flex gap-2">
            <Btn variant="outline" icon={Upload} onClick={() => setImporting(true)}>
              Import CSV/Excel
            </Btn>
            <Btn icon={Plus} onClick={() => setAdding(true)}>
              Add patient
            </Btn>
          </div>
        }
      />

      <div className="mb-4 rounded-[14px] border border-brand-border bg-white p-3.5 shadow-card">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-sans text-[12.5px] font-bold text-brand-text">
            <span className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-blueSoft text-brand-blue">
              <ListFilter size={14} />
            </span>
            Filter patients
          </div>
          {filtersActive && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] border-0 bg-blueSoft2 px-2.5 py-1.5 font-sans text-[11px] font-semibold text-brand-blue transition-colors hover:bg-blueSoft"
            >
              <RotateCcw size={12} />
              Clear filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-[minmax(230px,1.35fr)_minmax(170px,0.8fr)_minmax(180px,0.8fr)_minmax(190px,1fr)]">
          <div className="min-w-0">
            <label className="mb-1.5 block font-sans text-[10.5px] font-semibold uppercase tracking-[0.35px] text-textFaint">
              Patient search
            </label>
            <div className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-textFaint" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Name, payer or member ID..."
                className="h-[38px] py-2 pl-9 text-[12.5px]"
              />
            </div>
          </div>

          <div className="min-w-0">
            <label className="mb-1.5 block font-sans text-[10.5px] font-semibold uppercase tracking-[0.35px] text-textFaint">
              Appointment date
            </label>
            <ThemedDatePicker
              value={appointmentDate}
              onChange={(event) => setAppointmentDate(event.target.value)}
              ariaLabel="Filter by appointment date"
            />
          </div>

          <div className="min-w-0">
            <label className="mb-1.5 block font-sans text-[10.5px] font-semibold uppercase tracking-[0.35px] text-textFaint">
              Verification status
            </label>
            <ThemedFilterSelect
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              ariaLabel="Filter patients by verification status"
            >
              <option value="all">All statuses</option>
              <option value="not_verified">Not verified</option>
              <option value="in_progress">In progress</option>
              <option value="completed">Completed</option>
              <option value="partial">Partial</option>
              <option value="failed">Failed</option>
            </ThemedFilterSelect>
          </div>

          <div className="min-w-0">
            <label className="mb-1.5 block font-sans text-[10.5px] font-semibold uppercase tracking-[0.35px] text-textFaint">
              Insurance payer
            </label>
            <ThemedFilterSelect
              value={payerFilter}
              onChange={(event) => setPayerFilter(event.target.value)}
              ariaLabel="Filter patients by insurance payer"
            >
              <option value="all">All payers</option>
              {payerOptions.map((payer) => (
                <option key={payer} value={payer}>{payer}</option>
              ))}
            </ThemedFilterSelect>
          </div>
        </div>

        <div className="mt-3 border-t border-brand-border pt-2.5 font-sans text-[11.5px] text-textFaint">
          Showing <span className="font-semibold text-brand-text">{filtered.length}</span> of {clinicPatients.length} patients
        </div>
      </div>

      <Card noPad className="overflow-hidden">
        <div className="overflow-x-auto">
          <div className="min-w-[620px]">
            <div className="grid grid-cols-[1.4fr_1.2fr_1fr_0.9fr_24px] px-4 py-[11px] bg-[#F4F7FD] text-[11.5px] font-semibold text-textMute uppercase tracking-[0.3px]">
              <div>Patient</div>
              <div>Payer</div>
              <div>Appointment</div>
              <div>Status</div>
              <div />
            </div>
            {filtered.length === 0 && (
              <EmptyState icon={Users} text="No patients match the selected filters." />
            )}
            {filtered.map((patient) => (
              <PatientRow
                key={patient.id}
                p={patient}
                onSelect={(selectedPatient) =>
                  navigate(
                    `/patients/${encodeURIComponent(selectedPatient.id)}/eligibility`
                  )
                }
              />
            ))}
          </div>
        </div>
      </Card>

      {importing && (
        <PatientImportModal
          onClose={() => setImporting(false)}
          onImport={importPatients}
        />
      )}
      {adding && (
        <AddPatientModal
          saving={creatingPatient}
          onClose={() => setAdding(false)}
          onAdd={addPatient}
        />
      )}
    </div>
  );
}
