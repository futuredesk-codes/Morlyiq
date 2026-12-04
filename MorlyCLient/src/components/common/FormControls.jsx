import React, { useEffect, useRef, useState } from "react";
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Search } from "lucide-react";

export function Field({ label, children, hint, required = false, className = "" }) {
  return (
    <div className={`mb-3.5 ${className}`}>
      <div className="font-sans text-[12px] font-semibold text-textMute mb-1.5 uppercase tracking-[0.3px]">
        {label}{required && <span className="ml-1 text-brand-danger" aria-hidden="true">*</span>}
      </div>
      {children}
      {hint && (
        <div className="font-sans text-[11.5px] text-textFaint mt-1">
          {hint}
        </div>
      )}
    </div>
  );
}

const baseInputClasses =
  "px-3 py-[9px] rounded-[9px] border border-brand-border font-sans text-[13.5px] text-brand-text outline-none bg-white focus:border-brand-blue focus:ring-2 focus:ring-blueSoft transition-colors";

export function Input({ className = "", ...props }) {
  return <input className={`w-full ${baseInputClasses} ${className}`} {...props} />;
}

export function Select({ children, className = "", style, ...props }) {
  return (
    <select
      className={`${baseInputClasses} cursor-pointer ${className}`}
      style={style}
      {...props}
    >
      {children}
    </select>
  );
}

export function ThemedFilterSelect({
  children,
  value,
  onChange,
  className = "",
  ariaLabel = "Filter options",
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const options = React.Children.toArray(children).filter(
    (child) => React.isValidElement(child) && child.type === "option"
  );
  const selected = options.find((option) => option.props.value === value) || options[0];

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  const selectOption = (nextValue) => {
    onChange?.({ target: { value: nextValue }, currentTarget: { value: nextValue } });
    setOpen(false);
  };

  return (
    <div ref={rootRef} className={`relative min-w-0 ${className}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => !disabled && setOpen((current) => !current)}
        className={`flex h-[38px] w-full items-center justify-between gap-2 rounded-[9px] border bg-white px-3 text-left font-sans text-[12.5px] font-semibold outline-none transition-all focus-visible:ring-2 focus-visible:ring-blueSoft disabled:cursor-not-allowed disabled:opacity-60 ${
          open
            ? "border-brand-blue text-brand-text shadow-[0_0_0_3px_rgba(47,111,237,0.10)]"
            : "border-brand-border text-brand-text hover:border-borderStrong hover:bg-blueSoft2/40"
        }`}
      >
        <span className="min-w-0 truncate">{selected?.props.children || "Select"}</span>
        <ChevronDown
          size={14}
          className={`shrink-0 text-textMute transition-transform duration-200 ${open ? "rotate-180 text-brand-blue" : ""}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className="absolute left-0 top-[calc(100%+7px)] z-40 max-h-[260px] w-full min-w-[180px] overflow-y-auto rounded-[12px] border border-brand-border bg-white p-1.5 shadow-[0_16px_38px_rgba(8,44,107,0.18)] no-scrollbar"
        >
          {options.map((option) => {
            const optionValue = option.props.value;
            const isSelected = optionValue === value;
            return (
              <button
                type="button"
                role="option"
                aria-selected={isSelected}
                key={option.key || optionValue}
                onClick={() => selectOption(optionValue)}
                className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-[8px] border-0 px-3 py-2.5 text-left font-sans text-[12px] transition-colors ${
                  isSelected
                    ? "bg-blueSoft font-semibold text-brand-blue"
                    : "bg-transparent font-medium text-textMute hover:bg-blueSoft2 hover:text-brand-text"
                }`}
              >
                <span className="truncate">{option.props.children}</span>
                {isSelected && <Check size={14} strokeWidth={2.5} className="shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

const dateValue = (date) => [
  date.getFullYear(),
  String(date.getMonth() + 1).padStart(2, "0"),
  String(date.getDate()).padStart(2, "0"),
].join("-");

const parseDateValue = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || "");
  if (!match) return null;
  const parsed = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export function ThemedDatePicker({
  value,
  onChange,
  className = "",
  ariaLabel = "Choose date",
}) {
  const selectedDate = parseDateValue(value);
  const [open, setOpen] = useState(false);
  const [viewDate, setViewDate] = useState(() => {
    const initial = selectedDate || new Date();
    return new Date(initial.getFullYear(), initial.getMonth(), 1);
  });
  const rootRef = useRef(null);
  const today = new Date();
  const todayValue = dateValue(today);

  useEffect(() => {
    if (selectedDate) {
      setViewDate(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));
    }
  }, [value]);

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  const sendChange = (nextValue) => {
    onChange?.({ target: { value: nextValue }, currentTarget: { value: nextValue } });
    setOpen(false);
  };

  const firstOfMonth = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
  const gridStart = new Date(
    viewDate.getFullYear(),
    viewDate.getMonth(),
    1 - firstOfMonth.getDay()
  );
  const calendarDays = Array.from({ length: 42 }, (_, index) => new Date(
    gridStart.getFullYear(),
    gridStart.getMonth(),
    gridStart.getDate() + index
  ));
  const displayValue = selectedDate
    ? `${String(selectedDate.getDate()).padStart(2, "0")}-${String(selectedDate.getMonth() + 1).padStart(2, "0")}-${selectedDate.getFullYear()}`
    : "dd-mm-yyyy";

  return (
    <div ref={rootRef} className={`relative min-w-0 ${className}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className={`flex h-[38px] w-full cursor-pointer items-center justify-between gap-2 rounded-[9px] border bg-white px-3 text-left font-sans text-[12.5px] font-medium outline-none transition-all focus-visible:ring-2 focus-visible:ring-blueSoft ${
          open
            ? "border-brand-blue text-brand-text shadow-[0_0_0_3px_rgba(47,111,237,0.10)]"
            : "border-brand-border text-brand-text hover:border-borderStrong"
        }`}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <CalendarDays size={15} className="shrink-0 text-brand-blue" />
          <span className={selectedDate ? "text-brand-text" : "text-textFaint"}>{displayValue}</span>
        </span>
        <ChevronDown
          size={14}
          className={`shrink-0 text-textMute transition-transform duration-200 ${open ? "rotate-180 text-brand-blue" : ""}`}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={ariaLabel}
          className="absolute left-0 top-[calc(100%+7px)] z-50 w-[300px] max-w-[calc(100vw-32px)] rounded-[14px] border border-brand-border bg-white p-3 shadow-[0_18px_45px_rgba(8,44,107,0.20)]"
        >
          <div className="mb-2.5 flex items-center justify-between">
            <div className="font-sans text-[13px] font-bold text-brand-text">
              {viewDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setViewDate((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1))}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-[7px] border-0 bg-blueSoft2 text-textMute transition-colors hover:bg-blueSoft hover:text-brand-blue"
              >
                <ChevronLeft size={15} />
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setViewDate((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1))}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-[7px] border-0 bg-blueSoft2 text-textMute transition-colors hover:bg-blueSoft hover:text-brand-blue"
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>

          <div className="mb-1 grid grid-cols-7">
            {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day) => (
              <div key={day} className="py-1 text-center font-sans text-[10.5px] font-semibold text-textFaint">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-0.5">
            {calendarDays.map((day) => {
              const dayValue = dateValue(day);
              const inCurrentMonth = day.getMonth() === viewDate.getMonth();
              const isSelected = dayValue === value;
              const isToday = dayValue === todayValue;
              return (
                <button
                  type="button"
                  key={dayValue}
                  aria-label={day.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
                  aria-pressed={isSelected}
                  onClick={() => sendChange(dayValue)}
                  className={`relative flex h-8 w-full cursor-pointer items-center justify-center rounded-[8px] border font-sans text-[11.5px] transition-colors ${
                    isSelected
                      ? "border-brand-blue bg-brand-blue font-bold text-white shadow-[0_4px_10px_rgba(47,111,237,0.24)]"
                      : isToday
                        ? "border-brand-blue bg-blueSoft font-semibold text-brand-blue"
                        : inCurrentMonth
                          ? "border-transparent bg-transparent font-medium text-brand-text hover:bg-blueSoft2 hover:text-brand-blue"
                          : "border-transparent bg-transparent text-textFaint/60 hover:bg-blueSoft2"
                  }`}
                >
                  {day.getDate()}
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 flex items-center justify-between border-t border-brand-border pt-2.5">
            <button
              type="button"
              onClick={() => sendChange("")}
              className="cursor-pointer rounded-[7px] border-0 bg-transparent px-2 py-1.5 font-sans text-[11.5px] font-semibold text-textMute transition-colors hover:bg-blueSoft2 hover:text-brand-blue"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => sendChange(todayValue)}
              className="cursor-pointer rounded-[7px] border-0 bg-blueSoft px-2.5 py-1.5 font-sans text-[11.5px] font-semibold text-brand-blue transition-colors hover:bg-[#DCE7FC]"
            >
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function TextArea({ className = "", ...props }) {
  return (
    <textarea
      className={`w-full ${baseInputClasses} resize-y min-h-[76px] ${className}`}
      {...props}
    />
  );
}

export function Toggle({ on, onChange, label, disabled, className = "" }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={`flex items-center gap-2 bg-transparent border-0 cursor-pointer font-sans text-[13px] text-brand-text disabled:opacity-55 disabled:cursor-not-allowed ${className}`}
    >
      <span
        className={`w-[38px] h-[21px] rounded-full relative transition-colors duration-150 shrink-0 ${
          on ? "bg-brand-blue" : "bg-[#D7DEEC]"
        }`}
      >
        <span
          className={`absolute top-[2px] w-[17px] h-[17px] rounded-full bg-white transition-all duration-150 shadow-[0_1px_3px_rgba(0,0,0,0.25)] ${
            on ? "left-[19px]" : "left-[2px]"
          }`}
        />
      </span>
      {label && <span>{label}</span>}
    </button>
  );
}

export function SearchBox({ value, onChange, placeholder = "Search...", className = "" }) {
  return (
    <div className={`relative ${className}`}>
      <Search
        size={15}
        className="absolute left-[11px] top-[10px] text-textFaint"
      />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-[240px] pl-[34px] ${baseInputClasses} ${className}`}
      />
    </div>
  );
}
