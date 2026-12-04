"use client";

import { useEffect, useRef, useState } from "react";
import LucideIcon from "@/components/LucideIcon";

export default function ThemeSelect({ name, value, onChange, options, placeholder, invalid }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    function close(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  return (
    <div className={`theme-select ${open ? "open" : ""} ${invalid ? "invalid" : ""}`} ref={rootRef}>
      <input type="hidden" name={name} value={value} />
      <button type="button" className="theme-select-trigger" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className={value ? "selected-value" : "placeholder"}>{value || placeholder}</span>
        <LucideIcon name="chevronDown" size={20}/>
      </button>
      {open && <div className="theme-select-menu" role="listbox" aria-label={name}>
        {options.map((option) => <button type="button" role="option" aria-selected={value === option} key={option} onClick={() => { onChange(option); setOpen(false); }}><span>{option}</span>{value === option && <i><LucideIcon name="check" size={14}/></i>}</button>)}
      </div>}
    </div>
  );
}
