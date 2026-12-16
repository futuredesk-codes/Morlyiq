import { clearAdminSession, loadAdminSession } from "./session.js";

const API_BASE = import.meta.env.VITE_API_URL;

async function request(path = "", options = {}) {
  const token = loadAdminSession()?.token;
  let response;
  try {
    response = await fetch(`${API_BASE}/website-management${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new Error("Cannot reach the server. Please check your connection.");
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success === false) {
    if (response.status === 401) clearAdminSession();
    throw new Error(payload.message || `Request failed (${response.status})`);
  }
  return payload.data;
}

export const fetchWebsiteOverviewApi = () => request();

export async function exportWebsiteUsersApi() {
  const token = loadAdminSession()?.token;
  let response;
  try {
    response = await fetch(`${API_BASE}/website-management/users/export`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch {
    throw new Error("Cannot reach the server. Please check your connection.");
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    if (response.status === 401) clearAdminSession();
    throw new Error(payload.message || `Export failed (${response.status})`);
  }
  const blob = await response.blob();
  const disposition = response.headers.get("content-disposition") || "";
  const filename = disposition.match(/filename="?([^";]+)"?/i)?.[1] || "morlyiq-website-users.csv";
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export const createWebsiteJobApi = (job) =>
  request("/jobs", { method: "POST", body: JSON.stringify(job) });
export const updateWebsiteJobStatusApi = (id, status) =>
  request(`/jobs/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
export const updateWebsiteRecordStatusApi = (type, id, status) =>
  request(`/${type}/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
export const scheduleWebsiteDemoApi = (id, schedule) =>
  request(`/demo-requests/${id}/schedule`, { method: "POST", body: JSON.stringify(schedule) });

export async function fetchApplicationResumeApi(id) {
  const token = loadAdminSession()?.token;
  let response;
  try {
    response = await fetch(`${API_BASE}/website-management/applications/${id}/resume`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch {
    throw new Error("Cannot reach the server. Please check your connection.");
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    if (response.status === 401) clearAdminSession();
    throw new Error(payload.message || "Resume PDF could not be opened");
  }
  return response.blob();
}
