import React, { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ChevronRight, ChevronDown, Check, MapPin, Bell, BellRing, Menu, ArrowRight, LoaderCircle } from "lucide-react";
import { ROLES, VIEW_TITLES } from "../../constants/rbac";
import { IconBtn } from "../common/Button";
import { useApp } from "../../store/useApp";
import { markNotificationReadApi } from "../../services/notificationService";

function ThemeSelect({
  value,
  options,
  onChange,
  disabled = false,
  ariaLabel,
  className = "",
  menuClassName = "",
  onOpen,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef(null);
  const normalizedOptions = options.map((option) => (
    typeof option === "string" ? { value: option, label: option } : option
  ));
  const selected = normalizedOptions.find((option) => option.value === value) || normalizedOptions[0];

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (!rootRef.current?.contains(event.target)) setIsOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  const toggle = () => {
    if (disabled) return;
    setIsOpen((current) => {
      if (!current) onOpen?.();
      return !current;
    });
  };

  const choose = (nextValue) => {
    onChange(nextValue);
    setIsOpen(false);
  };

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        disabled={disabled}
        onClick={toggle}
        className={`flex items-center justify-between gap-2 border font-sans outline-none transition-all focus-visible:ring-2 focus-visible:ring-brand-blue/20 ${
          isOpen
            ? "border-brand-blue bg-white shadow-[0_0_0_3px_rgba(47,111,237,0.10)]"
            : "border-brand-border bg-white hover:border-borderStrong"
        } ${disabled ? "cursor-default" : "cursor-pointer"} ${className}`}
      >
        <span className="min-w-0 truncate">{selected?.label || "Select"}</span>
        {!disabled && (
          <ChevronDown
            size={14}
            className={`shrink-0 text-textMute transition-transform duration-200 ${isOpen ? "rotate-180 text-brand-blue" : ""}`}
          />
        )}
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute top-[calc(100%+7px)] z-50 overflow-hidden rounded-[12px] border border-brand-border bg-white p-1.5 shadow-[0_16px_38px_rgba(8,44,107,0.18)] ${menuClassName}`}
        >
          {normalizedOptions.map((option) => {
            const isSelected = option.value === value;
            return (
              <button
                type="button"
                role="option"
                aria-selected={isSelected}
                key={option.value}
                onClick={() => choose(option.value)}
                className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-[8px] border-0 px-3 py-2.5 text-left font-sans text-[12px] transition-colors ${
                  isSelected
                    ? "bg-blueSoft font-semibold text-brand-blue"
                    : "bg-transparent font-medium text-textMute hover:bg-blueSoft2 hover:text-brand-text"
                }`}
              >
                <span className="truncate">{option.label}</span>
                {isSelected && <Check size={14} strokeWidth={2.5} className="shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function Topbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    role,
    actualRole,
    setViewAsRole,
    tenant,
    clinics,
    clinicId,
    setClinicId,
    notifCount,
    clinicNotifications,
    setNotifications,
    push,
    toggleSidebar,
    sidebarCollapsed,
    toggleCollapse,
  } = useApp();
  const [open, setOpen] = useState(false);
  const [markingId, setMarkingId] = useState(null);

  const unreadNotifications = clinicNotifications.filter((notification) => !notification.read);

  const pathKey = location.pathname.replace(/^\//, "") || "dashboard";
  const title = VIEW_TITLES[pathKey] || "Dashboard";

  const handleMenuClick = () => {
    if (window.innerWidth >= 1024) {
      toggleCollapse();
    } else {
      toggleSidebar();
    }
  };

  const handleNotificationClick = async (notification) => {
    if (markingId || notification.read) return;

    setMarkingId(notification.id);
    try {
      const updated = await markNotificationReadApi(clinicId, notification.id);
      setNotifications((previous) => previous.map((item) => (
        item.id === notification.id ? updated : item
      )));

      if (notification.actionUrl) {
        setOpen(false);
        navigate(notification.actionUrl);
      }
    } catch (error) {
      push(`Could not mark notification as read: ${error.message}`, "danger");
    } finally {
      setMarkingId(null);
    }
  };

  return (
    <div className="h-[62px] bg-white border-b border-[#DFE6F5] flex items-center justify-between px-2.5 sm:px-6 sticky top-0 z-20 gap-1.5 sm:gap-3.5">
      {/* Left side: Hamburger button + Breadcrumbs */}
      <div className="flex items-center gap-1 sm:gap-2.5 min-w-0">
        <button
          type="button"
          onClick={handleMenuClick}
          className="p-1.5 rounded-[7px] text-textMute hover:text-brand-text hover:bg-blueSoft/50 transition-colors border-0 bg-transparent cursor-pointer flex items-center justify-center shrink-0"
          title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-label="Toggle Navigation"
        >
          <Menu size={19} />
        </button>

        <div className="font-sans text-[13px] sm:text-[13.5px] text-[#5E6C87] flex items-center gap-1.5 min-w-0">
          <span className="hidden md:inline shrink-0">{tenant?.name || "Bright Smiles Dental"}</span>
          <ChevronRight size={13} className="hidden md:inline shrink-0" />
          <span className="text-[#0F1B33] font-semibold truncate">{title}</span>
        </div>
      </div>

      {/* Right side: Clinic + Role + Notification Bell (Always single-line, shrink-0) */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 flex-nowrap shrink-0">
        {/* Clinic Selector */}
        {clinics.length > 0 && (
        <div className="flex items-center gap-1">
          <MapPin size={13} color="#8C97AE" className="shrink-0 hidden md:inline" />
          <ThemeSelect
            value={clinicId}
            onChange={setClinicId}
            disabled={clinics.length < 2}
            ariaLabel="Select clinic"
            options={clinics.map((clinic) => ({ value: clinic.id, label: clinic.name }))}
            onOpen={() => setOpen(false)}
            className="h-[32px] w-[105px] rounded-[9px] px-2 text-[11px] font-medium text-brand-text min-[480px]:w-[150px] sm:w-[200px] sm:px-2.5 sm:text-[12.5px] md:w-[220px]"
            menuClassName="right-0 w-[240px] sm:left-0 sm:right-auto sm:w-full"
          />
        </div>
        )}

        {/* Viewing as: only the practice Owner can preview other roles */}
        {actualRole === "Owner" && (
        <div className="flex items-center gap-1 bg-[#F1F5FE] border border-[#DFE6F5] rounded-[9px] p-0.5 sm:py-1 sm:pl-2.5 sm:pr-1">
          <span className="font-sans text-[11px] sm:text-[11.5px] text-[#5E6C87] font-semibold whitespace-nowrap hidden sm:inline pl-0.5">
            Viewing as
          </span>
          <ThemeSelect
            value={role}
            onChange={setViewAsRole}
            ariaLabel="View dashboard as role"
            options={ROLES}
            onOpen={() => setOpen(false)}
            className="h-[27px] w-[70px] rounded-[7px] px-2 text-[11px] font-semibold text-brand-text sm:h-[30px] sm:w-[100px] sm:text-[12.5px]"
            menuClassName="right-0 w-[150px]"
          />
        </div>
        )}

        {/* Notification Bell */}
        <div className="relative shrink-0">
          <IconBtn
            icon={Bell}
            onClick={() => setOpen((o) => !o)}
            title="Notifications"
          />
          {notifCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 bg-[#C23B3B] text-white text-[9px] font-bold rounded-full px-1 min-w-[14px] text-center pointer-events-none leading-tight py-[1px]">
              {notifCount}
            </span>
          )}
          {open && (
            <div className="absolute right-0 top-10 w-[calc(100vw-20px)] max-w-[360px] overflow-hidden rounded-[16px] border border-brand-border bg-white shadow-[0_18px_50px_rgba(8,44,107,0.18)] z-30">
              <div className="flex items-center justify-between gap-3 border-b border-brand-border bg-gradient-to-r from-blueSoft2 to-white px-4 py-3.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-brand-blue text-white shadow-[0_6px_14px_rgba(47,111,237,0.22)]">
                    <BellRing size={17} />
                  </span>
                  <div className="min-w-0 font-sans">
                    <div className="text-[13.5px] font-bold text-brand-text">Notifications</div>
                    <div className="mt-0.5 text-[10.5px] font-medium text-textFaint">
                      {notifCount > 0 ? `${notifCount} unread update${notifCount === 1 ? "" : "s"}` : "You're all caught up"}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-[8px] border-0 bg-blueSoft px-2.5 py-1.5 font-sans text-[10.5px] font-bold text-brand-blue transition-colors hover:bg-[#DCE7FC]"
                  onClick={() => {
                    setOpen(false);
                    navigate("/notifications");
                  }}
                >
                  View all
                  <ArrowRight size={12} />
                </button>
              </div>
              {unreadNotifications.length === 0 ? (
                <div className="flex flex-col items-center px-5 py-8 text-center font-sans">
                  <span className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-blueSoft text-brand-blue">
                    <Bell size={18} />
                  </span>
                  <span className="text-[12.5px] font-semibold text-brand-text">No unread notifications</span>
                  <span className="mt-1 text-[11px] text-textFaint">New updates will appear here.</span>
                </div>
              ) : (
                <div className="max-h-[calc(100vh-145px)] overflow-y-auto overscroll-contain p-2 no-scrollbar sm:max-h-[480px]">
                  {unreadNotifications.map((notification) => (
                    <button
                      type="button"
                      key={notification.id}
                      disabled={markingId === notification.id}
                      onClick={() => handleNotificationClick(notification)}
                      className="group flex w-full cursor-pointer gap-2.5 rounded-[10px] border-0 bg-transparent px-2.5 py-2.5 text-left font-sans transition-colors hover:bg-blueSoft2 disabled:cursor-wait disabled:opacity-60"
                    >
                      {markingId === notification.id ? (
                        <LoaderCircle size={14} className="mt-0.5 shrink-0 animate-spin text-brand-blue" />
                      ) : (
                        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-blue ring-4 ring-blueSoft" />
                      )}
                      <span className="text-[12px] leading-[1.55] text-textMute group-hover:text-brand-text">
                        {notification.text}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
