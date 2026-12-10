import React, { useEffect, useState } from "react";
import { Outlet, Navigate, Link, useLocation } from "react-router-dom";
import { Building2, ArrowRight } from "lucide-react";
import { canView } from "../../constants/rbac";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { ToastStack } from "../common/Feedback";
import { useApp } from "../../store/useApp";
import { fetchMeApi } from "../../services/authService";
import { fetchNotificationsApi } from "../../services/notificationService";
import { SessionLoader } from "../common/SessionLoader";

export function AppLayout() {
  const { authed, token, logout, role, clinicId, clinics, setClinics, toasts, sidebarOpen, setSidebarOpen, setNotifications, tenant, setTenant, platformSettings } = useApp();
  const location = useLocation();
  const [checkingSession, setCheckingSession] = useState(Boolean(authed && token));

  // If this device was signed out elsewhere (Active sessions / password change), leave. Every API call also
  // does this on a 401, so this only matters on a page that is just sitting open. Checked on load, when the
  // tab is shown again, and every 5 minutes while it is visible — not in the background.
  useEffect(() => {
    if (!authed || !token) {
      setCheckingSession(false);
      return undefined;
    }
    let active = true;
    setCheckingSession(true);
    const check = ({ initial = false } = {}) =>
      fetchMeApi(token)
        .then((session) => {
          // /auth/me also reconciles linked Stedi enrollment statuses. Keep
          // Redux and localStorage aligned with the fresh server response so a
          // browser reload does not continue showing stale cached clinic data.
          if (active && Array.isArray(session?.clinics)) setClinics(session.clinics);
          if (active && session?.tenant) setTenant(session.tenant);
        })
        .catch((err) => {
          if (active && ["SESSION_EXPIRED", "INVALID_TOKEN", "UNAUTHENTICATED", "ACCOUNT_UNAVAILABLE"].includes(err.code)) {
            logout();
          }
        })
        .finally(() => {
          if (active && initial) setCheckingSession(false);
        });
    const onVisible = () => document.visibilityState === "visible" && check();
    check({ initial: true });
    document.addEventListener("visibilitychange", onVisible);
    const id = setInterval(onVisible, 5 * 60_000);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(id);
    };
  }, [authed, token, logout, setClinics, setTenant]);

  // Keep the bell and Notifications page current on every Client Panel route.
  // The backend applies the real user's tenant, active-clinic and role filters.
  useEffect(() => {
    if (!authed || !token || !clinicId) {
      setNotifications([]);
      return undefined;
    }
    let active = true;
    const load = () => fetchNotificationsApi(clinicId)
      .then(({ notifications }) => {
        if (active) setNotifications(notifications);
      })
      .catch(() => {});
    const onVisible = () => document.visibilityState === "visible" && load();
    load();
    document.addEventListener("visibilitychange", onVisible);
    const id = setInterval(load, 60_000);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(id);
    };
  }, [authed, token, clinicId, setNotifications]);

  // Keep touch scrolling inside the mobile drawer while it is open.
  useEffect(() => {
    if (!sidebarOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    const previousOverscrollBehavior = document.body.style.overscrollBehavior;
    document.body.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "none";

    return () => {
      document.body.style.overflow = previousOverflow;
      document.body.style.overscrollBehavior = previousOverscrollBehavior;
    };
  }, [sidebarOpen]);

  if (!authed) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const pathKey = location.pathname.replace(/^\//, "") || "dashboard";
  if (!canView(pathKey, role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="app-min-viewport-height desktop-app-viewport-height bg-[#F4F7FD] font-sans">
      {checkingSession && <SessionLoader />}
      <div className="app-min-viewport-height desktop-app-viewport-height flex relative">
        {/* Mobile Backdrop Overlay */}
        {sidebarOpen && (
          <div
            className="app-viewport-height fixed inset-0 bg-black/40 backdrop-blur-[2px] z-40 lg:hidden transition-opacity"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* Sidebar Drawer */}
        <Sidebar />

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 lg:h-full lg:overflow-hidden">
          <Topbar />
          <main className="flex-1 min-h-0 p-3.5 sm:p-5 lg:p-[26px] overflow-auto lg:overflow-y-auto lg:overscroll-contain">
            {clinics.length === 0 && location.pathname !== "/clinics" && (
              <div role="alert" className="mb-4 flex flex-col gap-3 rounded-[12px] border border-brand-blue/20 bg-blueSoft2 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-navy text-white shadow-[0_6px_14px_rgba(15,65,148,0.22)]">
                    <Building2 size={19} />
                  </span>
                  <div className="font-sans">
                    <div className="text-[13.5px] font-bold text-brand-text">Create your first clinic</div>
                    <div className="mt-1 text-[12.5px] leading-5 text-textMute">Clinic setup is required before you can use patients, eligibility, claims, staff, and other clinic tools.</div>
                  </div>
                </div>
                <Link to="/clinics" className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-[9px] bg-navy px-3.5 font-sans text-[12.5px] font-bold text-white no-underline transition-colors hover:bg-[#082C6B]">
                  Create clinic
                  <ArrowRight size={14} />
                </Link>
              </div>
            )}
            {tenant?.status === "trial" && tenant.trialEndsAt && new Date(tenant.trialEndsAt) <= new Date() && <div role="alert" className="mb-4 rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm">
              Your practice trial has ended. Review your subscription or contact <a className="underline" href={`mailto:${platformSettings?.supportEmail || ""}`}>support</a>.
            </div>}
            <Outlet />
          </main>
        </div>
      </div>
      <ToastStack toasts={toasts} />
    </div>
  );
}
