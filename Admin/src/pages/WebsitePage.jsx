import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { BriefcaseBusiness, CalendarCheck, CalendarClock, ChevronDown, Download, Eye, Globe2, Plus, RefreshCw, UserRoundCheck, Users } from "lucide-react";
import { Badge } from "../components/common/Badge.jsx";
import { Btn } from "../components/common/Button.jsx";
import { Card, EmptyState, SectionHeader } from "../components/common/Card.jsx";
import { Field, Input, Select, TextArea } from "../components/common/FormControls.jsx";
import { Modal } from "../components/common/Modal.jsx";
import { C } from "../constants/theme.js";
import { useAdmin } from "../store/useAdmin.js";
import {
  createWebsiteJobApi,
  exportWebsiteUsersApi,
  fetchApplicationResumeApi,
  fetchWebsiteOverviewApi,
  scheduleWebsiteDemoApi,
  updateWebsiteJobStatusApi,
  updateWebsiteRecordStatusApi,
} from "../services/websiteService.js";

const TABS = [
  ["users", "Website users"],
  ["demos", "Demo requests"],
  ["jobs", "Jobs"],
  ["applications", "Applications"],
];
const tone = (status) => ({
  active: "success", published: "success", hired: "success", scheduled: "success",
  new: "blue", reviewing: "blue", shortlisted: "blue", draft: "neutral",
  contacted: "warn", closed: "neutral", rejected: "danger", deactivated: "danger",
}[status] || "neutral");
const dateTime = (value) => value ? new Date(value).toLocaleString() : "Never";
const padDatePart = (value) => String(value).padStart(2, "0");
const localInputDateTime = (value) => {
  const date = new Date(value);
  return `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}-${padDatePart(date.getDate())}T${padDatePart(date.getHours())}:${padDatePart(date.getMinutes())}`;
};

function Metric({ icon: Icon, label, value, color = C.navy }) {
  return <Card><div className="flex items-center gap-3"><span className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: C.blueSoft, color }}><Icon size={20}/></span><div><div className="text-2xl font-extrabold" style={{ color: C.text }}>{value ?? 0}</div><div className="text-xs font-semibold" style={{ color: C.textMute }}>{label}</div></div></div></Card>;
}

function StatusSelect({ value, options, onChange }) {
  return <select value={value} onChange={(event) => onChange(event.target.value)} className="rounded-lg border px-2 py-1.5 text-xs font-semibold bg-white" style={{ borderColor: C.border, color: C.text }}>{options.map((item) => <option key={item}>{item}</option>)}</select>;
}

function DataTable({ headers, children, empty, columnWidths = [], tableClassName = "" }) {
  return <Card noPad><div className="overflow-x-auto"><table className={`w-full min-w-[760px] border-collapse ${columnWidths.length ? "table-fixed" : ""} ${tableClassName}`}>{columnWidths.length > 0 && <colgroup>{columnWidths.map((width, index) => <col key={`${width}-${index}`} style={{ width }}/>)}</colgroup>}<thead><tr style={{ background: C.blueSoft2 }}>{headers.map((item) => <th key={item} className="px-4 py-3.5 text-left align-middle text-[11px] font-bold uppercase leading-4 tracking-wide" style={{ color: C.textMute }}>{item}</th>)}</tr></thead><tbody>{children}</tbody></table>{!React.Children.count(children) && <EmptyState icon={Globe2} text={empty}/>}</div></Card>;
}

const Cell = ({ children, className = "" }) => <td className={`border-t px-4 py-3.5 align-middle text-[13px] leading-5 ${className}`} style={{ borderColor: C.border, color: C.text }}>{children}</td>;

function ExpandableMessage({ message }) {
  const [open, setOpen] = useState(false);
  if (!message) return <span style={{ color: C.textFaint }}>—</span>;
  return (
    <div className="w-full min-w-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="w-full rounded-lg border bg-white px-2.5 py-1.5 text-left transition-colors hover:bg-slate-50"
        style={{ borderColor: open ? C.blue : C.border }}
      >
        <span className={`block break-words text-[12.5px] leading-5 ${open ? "" : "truncate"}`} style={{ color: C.text }}>
          {message}
        </span>
        <span className="mt-1 flex items-center justify-between text-[10.5px] font-semibold" style={{ color: C.blue }}>
          {open ? "Hide message" : "View full message"}
          <ChevronDown size={14} className={`transition-transform ${open ? "rotate-180" : ""}`} />
        </span>
      </button>
    </div>
  );
}

export default function WebsitePage() {
  const { push } = useAdmin();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const [data, setData] = useState({ summary: {}, users: [], demoRequests: [], jobs: [], applications: [] });
  const [tab, setTab] = useState(() => TABS.some(([key]) => key === requestedTab) ? requestedTab : "users");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [exportingUsers, setExportingUsers] = useState(false);
  const [schedulingDemo, setSchedulingDemo] = useState(null);
  const [sendingDemoInvite, setSendingDemoInvite] = useState(false);

  const load = async () => {
    setLoading(true);
    try { setData(await fetchWebsiteOverviewApi()); }
    catch (error) { push(`Could not load website data: ${error.message}`, "danger"); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  useEffect(() => {
    if (TABS.some(([key]) => key === requestedTab)) setTab(requestedTab);
  }, [requestedTab]);

  const selectTab = (nextTab) => {
    setTab(nextTab);
    setSearchParams(nextTab === "users" ? {} : { tab: nextTab }, { replace: true });
  };

  async function changeJobStatus(job, status) {
    try {
      const { job: updated } = await updateWebsiteJobStatusApi(job.id, status);
      setData((current) => ({ ...current, jobs: current.jobs.map((item) => item.id === job.id ? updated : item) }));
      push("Website job status updated");
    } catch (error) { push(error.message, "danger"); }
  }

  async function changeRecordStatus(type, record, status) {
    try {
      const { record: updated } = await updateWebsiteRecordStatusApi(type, record.id, status);
      const key = type === "demos" ? "demoRequests" : "applications";
      setData((current) => ({ ...current, [key]: current[key].map((item) => item.id === record.id ? updated : item) }));
      push("Website record status updated");
    } catch (error) { push(error.message, "danger"); }
  }

  async function createJob(job) {
    try {
      const { job: created } = await createWebsiteJobApi(job);
      setData((current) => ({ ...current, jobs: [created, ...current.jobs] }));
      setCreating(false);
      selectTab("jobs");
      push("Website job created");
    } catch (error) { push(error.message, "danger"); }
  }

  async function exportUsers() {
    setExportingUsers(true);
    try {
      await exportWebsiteUsersApi();
      push("All website users exported to CSV");
    } catch (error) {
      push(error.message || "Website users export failed", "danger");
    } finally {
      setExportingUsers(false);
    }
  }

  async function scheduleDemo(details) {
    setSendingDemoInvite(true);
    try {
      const { record } = await scheduleWebsiteDemoApi(schedulingDemo.id, details);
      setData((current) => ({ ...current, demoRequests: current.demoRequests.map((item) => item.id === record.id ? record : item) }));
      setSchedulingDemo(null);
      push("Demo schedule invitation sent");
    } catch (error) {
      push(error.message || "Demo invitation could not be sent", "danger");
    } finally {
      setSendingDemoInvite(false);
    }
  }

  async function viewResume(application) {
    const preview = window.open("about:blank", "_blank");
    if (!preview) {
      push("Allow popups to view the resume PDF", "danger");
      return;
    }
    preview.opener = null;
    preview.document.title = "Loading resume...";
    try {
      const blob = await fetchApplicationResumeApi(application.id);
      const url = URL.createObjectURL(blob);
      preview.location.replace(url);
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      preview.close();
      push(error.message, "danger");
    }
  }

  return <div>
    <SectionHeader
      title="Website Management"
      subtitle="Super Admin view of website accounts, enquiries and careers"
      action={(
        <div className="flex items-center gap-2">
          <Btn icon={RefreshCw} variant="outline" disabled={loading} onClick={() => void load()}>
            {loading ? "Refreshing…" : "Refresh"}
          </Btn>
          <Btn icon={Plus} onClick={() => setCreating(true)}>Post job</Btn>
        </div>
      )}
    />
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3 mb-5">
      <Metric icon={Users} label="Website signups" value={data.summary.websiteUsers}/>
      <Metric icon={UserRoundCheck} label="Users signed in" value={data.summary.signedInUsers}/>
      <Metric icon={CalendarCheck} label="New demo requests" value={data.summary.newDemoRequests}/>
      <Metric icon={BriefcaseBusiness} label="Published jobs" value={data.summary.publishedJobs}/>
      <Metric icon={Globe2} label="New applications" value={data.summary.newApplications}/>
    </div>

    <div className="flex items-center justify-between gap-3 overflow-x-auto pb-2 mb-3">
      <div className="flex gap-2">
        {TABS.map(([key, label]) => <button key={key} type="button" onClick={() => selectTab(key)} className="px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap border" style={{ background: tab === key ? C.navy : C.surface, color: tab === key ? "#fff" : C.textMute, borderColor: tab === key ? C.navy : C.border }}>{label}</button>)}
      </div>
      {tab === "users" && <Btn icon={Download} variant="outline" onClick={exportUsers} disabled={exportingUsers} className="shrink-0">{exportingUsers ? "Exporting…" : "Export all users CSV"}</Btn>}
    </div>

    {loading && <Card><div className="text-center text-sm" style={{ color: C.textMute }}>Loading website data...</div></Card>}
    {!loading && tab === "users" && <DataTable headers={["Name", "Email", "Status", "Signed up", "Last sign in"]} empty="No website accounts yet.">{data.users.map((user) => <tr key={user.id}><Cell className="font-semibold">{user.name}</Cell><Cell>{user.email}</Cell><Cell><Badge text={user.status} tone={tone(user.status)}/></Cell><Cell>{dateTime(user.createdAt)}</Cell><Cell>{dateTime(user.lastLoginAt)}</Cell></tr>)}</DataTable>}
    {!loading && tab === "demos" && <DataTable tableClassName="min-w-[1180px]" columnWidths={["14%", "10%", "9%", "19%", "10%", "14%", "10%", "14%"]} headers={["Contact", "Practice", "Clinics / role", "Message", "Received", "Scheduled contact", "Status", "Action"]} empty="No demo requests yet.">{data.demoRequests.map((item) => <tr key={item.id} className="transition-colors hover:bg-slate-50/70"><Cell><b className="block leading-5">{item.name}</b><div className="mt-0.5 break-words text-xs leading-4" style={{ color: C.textMute }}>{item.email}{item.phone ? ` · ${item.phone}` : ""}</div></Cell><Cell className="break-words">{item.practice}</Cell><Cell className="break-words">{item.clinics} · {item.role}</Cell><Cell><ExpandableMessage message={item.message}/></Cell><Cell>{dateTime(item.createdAt)}</Cell><Cell>{item.schedule?.contactAt ? <><b className="block leading-5">{dateTime(item.schedule.contactAt)}</b><div className="mt-0.5 text-xs leading-4" style={{ color: C.textMute }}>{item.schedule.timeZone} · {item.schedule.durationMinutes} min</div></> : <span style={{ color: C.textFaint }}>Not scheduled</span>}</Cell><Cell><StatusSelect value={item.status} options={["new","contacted","scheduled","closed"]} onChange={(status) => changeRecordStatus("demos", item, status)}/></Cell><Cell className="whitespace-nowrap"><Btn icon={CalendarClock} size="sm" variant="outline" disabled={item.status === "closed"} title={item.status === "closed" ? "Reopen this request before scheduling" : "Send a scheduled demo email"} onClick={() => setSchedulingDemo(item)}>{item.schedule?.emailStatus === "sent" ? "Reschedule" : "Schedule email"}</Btn></Cell></tr>)}</DataTable>}
    {!loading && tab === "jobs" && <DataTable headers={["Role", "Department", "Location", "Type", "Created", "Status"]} empty="No website jobs created yet.">{data.jobs.map((job) => <tr key={job.id}><Cell><b>{job.title}</b><div className="text-xs max-w-[300px]" style={{ color: C.textMute }}>{job.summary}</div></Cell><Cell>{job.department}</Cell><Cell>{job.location}</Cell><Cell>{job.type}</Cell><Cell>{dateTime(job.createdAt)}</Cell><Cell><StatusSelect value={job.status} options={["draft","published","closed"]} onChange={(status) => changeJobStatus(job, status)}/></Cell></tr>)}</DataTable>}
    {!loading && tab === "applications" && <DataTable headers={["Applicant", "Role", "Experience", "Resume", "Received", "Status"]} empty="No career applications yet.">{data.applications.map((item) => <tr key={item.id}><Cell><b>{item.name}</b><div className="text-xs" style={{ color: C.textMute }}>{item.email}{item.phone ? ` · ${item.phone}` : ""}</div></Cell><Cell>{item.jobTitle}</Cell><Cell>{item.experience}<div className="text-xs" style={{ color: C.textMute }}>{item.location}</div></Cell><Cell>{item.resume?.storedName ? <button type="button" onClick={() => viewResume(item)} className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold bg-white" style={{ borderColor: C.borderStrong, color: C.navy }}><Eye size={14}/> View PDF</button> : <span style={{ color: C.textFaint }}>Not stored</span>}</Cell><Cell>{dateTime(item.createdAt)}</Cell><Cell><StatusSelect value={item.status} options={["new","reviewing","shortlisted","rejected","hired"]} onChange={(status) => changeRecordStatus("applications", item, status)}/></Cell></tr>)}</DataTable>}
    {creating && <CreateJobModal onClose={() => setCreating(false)} onCreate={createJob}/>}
    {schedulingDemo && <ScheduleDemoModal demo={schedulingDemo} busy={sendingDemoInvite} onClose={() => !sendingDemoInvite && setSchedulingDemo(null)} onSchedule={scheduleDemo}/>} 
  </div>;
}

function ScheduleDemoModal({ demo, busy, onClose, onSchedule }) {
  const defaultDate = demo.schedule?.contactAt ? new Date(demo.schedule.contactAt) : new Date(Date.now() + 24 * 60 * 60_000);
  if (!demo.schedule?.contactAt) {
    defaultDate.setMinutes(defaultDate.getMinutes() < 30 ? 30 : 0, 0, 0);
    if (defaultDate.getMinutes() === 0) defaultDate.setHours(defaultDate.getHours() + 1);
  }
  const [contactAt, setContactAt] = useState(localInputDateTime(defaultDate));
  const [durationMinutes, setDurationMinutes] = useState(String(demo.schedule?.durationMinutes || 30));
  const [note, setNote] = useState(demo.schedule?.note || "");
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const selectedDate = new Date(contactAt);
  const valid = contactAt && !Number.isNaN(selectedDate.getTime()) && selectedDate.getTime() >= Date.now() + 5 * 60_000 && note.length <= 1000;
  const send = () => onSchedule({ contactAt: selectedDate.toISOString(), durationMinutes: Number(durationMinutes), timeZone, note });
  return <Modal title={demo.schedule?.emailStatus === "sent" ? "Reschedule demo invitation" : "Schedule demo invitation"} onClose={onClose} footer={<><Btn variant="outline" onClick={onClose} disabled={busy}>Cancel</Btn><Btn icon={CalendarClock} onClick={send} disabled={!valid || busy}>{busy ? "Sending…" : "Send schedule email"}</Btn></>}>
    <div className="rounded-xl border p-4 mb-4" style={{ borderColor: C.border, background: C.blueSoft2 }}>
      <div className="font-semibold text-sm" style={{ color: C.text }}>{demo.name} · {demo.practice}</div>
      <div className="text-xs mt-1" style={{ color: C.textMute }}>Invitation will be sent to {demo.email}</div>
    </div>
    <Field label="Contact date & time" hint={`Shown in your local timezone: ${timeZone}`}><Input type="datetime-local" min={localInputDateTime(new Date(Date.now() + 5 * 60_000))} value={contactAt} disabled={busy} onChange={(event) => setContactAt(event.target.value)}/></Field>
    <Field label="Expected duration"><Select value={durationMinutes} disabled={busy} onChange={(event) => setDurationMinutes(event.target.value)}><option value="15">15 minutes</option><option value="30">30 minutes</option><option value="45">45 minutes</option><option value="60">60 minutes</option><option value="90">90 minutes</option></Select></Field>
    <Field label="Email note (optional)" hint={`${note.length}/1000 characters`}><TextArea value={note} maxLength={1000} disabled={busy} placeholder="Add joining details or anything the practice should prepare." onChange={(event) => setNote(event.target.value)}/></Field>
    <p className="text-xs leading-5 m-0" style={{ color: C.textMute }}>The email is sent immediately with the selected contact time and an attached calendar invitation.</p>
  </Modal>;
}

function CreateJobModal({ onClose, onCreate }) {
  const [form, setForm] = useState({ title: "", department: "", location: "Remote", type: "Full-time", experience: "", summary: "", responsibilities: "", requirements: "", status: "draft" });
  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const valid = form.title && form.department && form.location && form.type && form.experience && form.summary;
  return <Modal title="Post a website job" onClose={onClose} footer={<><Btn variant="outline" onClick={onClose}>Cancel</Btn><Btn disabled={!valid} onClick={() => onCreate(form)}>Save job</Btn></>}>
    <div className="grid sm:grid-cols-2 gap-x-3">
      <Field label="Job title"><Input autoFocus value={form.title} onChange={set("title")}/></Field>
      <Field label="Department"><Input value={form.department} onChange={set("department")} placeholder="Engineering"/></Field>
      <Field label="Location"><Input value={form.location} onChange={set("location")}/></Field>
      <Field label="Employment type"><Select value={form.type} onChange={set("type")}><option>Full-time</option><option>Part-time</option><option>Contract</option><option>Internship</option></Select></Field>
      <Field label="Experience"><Input value={form.experience} onChange={set("experience")} placeholder="3+ years"/></Field>
      <Field label="Initial status"><Select value={form.status} onChange={set("status")}><option value="draft">Draft</option><option value="published">Published</option></Select></Field>
    </div>
    <Field label="Summary"><TextArea value={form.summary} onChange={set("summary")}/></Field>
    <Field label="Responsibilities" hint="One item per line"><TextArea value={form.responsibilities} onChange={set("responsibilities")}/></Field>
    <Field label="Requirements" hint="One item per line"><TextArea value={form.requirements} onChange={set("requirements")}/></Field>
  </Modal>;
}
