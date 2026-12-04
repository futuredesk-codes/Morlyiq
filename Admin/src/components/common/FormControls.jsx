import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { C } from "../../constants/theme.js";

export const inputStyle = {
  width: "100%",
  padding: "9px 12px",
  borderRadius: 9,
  border: `1px solid ${C.border}`,
  fontFamily: "Inter, sans-serif",
  fontSize: 13.5,
  color: C.text,
  outline: "none",
  background: "#fff",
};

export function Input({ style, className = "", ...props }) {
  return (
    <input
      {...props}
      className={`focus:border-brand-blue focus:ring-2 focus:ring-brand-blueSoft transition-all ${className}`}
      style={{ ...inputStyle, ...style }}
    />
  );
}

export function Select({ children, style, className = "", ...props }) {
  return (
    <select
      {...props}
      className={`focus:border-brand-blue focus:ring-2 focus:ring-brand-blueSoft transition-all ${className}`}
      style={{ ...inputStyle, ...style }}
    >
      {children}
    </select>
  );
}

export function ThemedFilterSelect({
  children,
  value,
  onChange,
  style,
  className = "",
  ariaLabel = "Filter options",
  menuAlign = "left",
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
    onChange?.({
      target: { value: nextValue },
      currentTarget: { value: nextValue },
    });
    setOpen(false);
  };

  return (
    <div ref={rootRef} className={`relative shrink-0 ${className}`} style={style}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => !disabled && setOpen((current) => !current)}
        className={`flex h-[34px] w-full items-center justify-between gap-2 rounded-[9px] border bg-white px-3 text-left font-sans text-[12px] font-semibold outline-none transition-all focus-visible:ring-2 focus-visible:ring-brand-blueSoft disabled:cursor-not-allowed disabled:opacity-60 ${
          open
            ? "border-brand-blue text-brand-text shadow-[0_0_0_3px_rgba(47,111,237,0.10)]"
            : "border-brand-border text-brand-text hover:border-brand-borderStrong hover:bg-blueSoft2/40"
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
          className={`absolute top-[calc(100%+7px)] z-50 max-h-[260px] w-max min-w-full max-w-[min(320px,calc(100vw-32px))] overflow-y-auto rounded-[12px] border border-brand-border bg-white p-1.5 shadow-[0_16px_38px_rgba(8,44,107,0.18)] no-scrollbar ${
            menuAlign === "right" ? "right-0" : "left-0"
          }`}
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

export function TextArea({ style, className = "", ...props }) {
  return (
    <textarea
      {...props}
      className={`focus:border-brand-blue focus:ring-2 focus:ring-brand-blueSoft transition-all ${className}`}
      style={{
        ...inputStyle,
        resize: "vertical",
        minHeight: 76,
        ...style,
      }}
    />
  );
}

export function Field({ label, children, hint, style }) {
  return (
    <div style={{ marginBottom: 14, ...style }}>
      {label && (
        <div
          style={{
            fontFamily: "Inter, sans-serif",
            fontSize: 12,
            fontWeight: 600,
            color: C.textMute,
            marginBottom: 6,
            textTransform: "uppercase",
            letterSpacing: 0.3,
          }}
        >
          {label}
        </div>
      )}
      {children}
      {hint && (
        <div
          style={{
            fontFamily: "Inter, sans-serif",
            fontSize: 11.5,
            color: C.textFaint,
            marginTop: 5,
          }}
        >
          {hint}
        </div>
      )}
    </div>
  );
}

export function CheckRow({ label, checked, onChange, sub, style }) {
  return (
    <label
      className="flex items-start gap-2.5 py-1.5 cursor-pointer select-none"
      style={{
        fontFamily: "Inter, sans-serif",
        ...style,
      }}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 w-4 h-4 rounded shrink-0 cursor-pointer"
        style={{ accentColor: C.blue }}
      />
      <span>
        <div style={{ fontSize: 13, color: C.text, fontWeight: 500 }}>
          {label}
        </div>
        {sub && (
          <div style={{ fontSize: 11.5, color: C.textFaint }}>{sub}</div>
        )}
      </span>
    </label>
  );
}

export function Toggle({ on, onChange, label, disabled, style }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChange(!on)}
      className="inline-flex items-center gap-2 bg-transparent border-0 select-none transition-opacity"
      style={{
        cursor: disabled ? "not-allowed" : "pointer",
        fontFamily: "Inter, sans-serif",
        fontSize: 13,
        color: C.text,
        opacity: disabled ? 0.55 : 1,
        ...style,
      }}
    >
      <span
        style={{
          width: 38,
          height: 21,
          borderRadius: 999,
          background: on ? C.blue : "#D7DEEC",
          position: "relative",
          transition: "background .15s",
          flexShrink: 0,
          display: "inline-block",
        }}
      >
        <span
          style={{
            position: "absolute",
            top: 2,
            left: on ? 19 : 2,
            width: 17,
            height: 17,
            borderRadius: "50%",
            background: "#fff",
            transition: "left .15s",
            boxShadow: "0 1px 3px rgba(0,0,0,0.25)",
            display: "block",
          }}
        />
      </span>
      {label && <span>{label}</span>}
    </button>
  );
}

export function SearchBox({ value, onChange, placeholder = "Search...", style, className = "" }) {
  return (
    <div className={`relative ${className}`} style={{ ...style }}>
      <Search
        size={15}
        color={C.textFaint}
        style={{ position: "absolute", left: 11, top: 10 }}
      />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        style={{
          ...inputStyle,
          paddingLeft: 34,
          width: 240,
          maxWidth: "100%",
        }}
      />
    </div>
  );
}
