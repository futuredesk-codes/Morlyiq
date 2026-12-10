import { LOGO_ICON, LOGO_WORDMARK } from "./logo";

export const C = {
  navy: "#0B3B8C",
  navyDeep: "#082C6B",
  blue: "#2F6FED",
  blueSoft: "#E8EFFD",
  blueSoft2: "#F1F5FE",
  bg: "#F4F7FD",
  surface: "#FFFFFF",
  border: "#DFE6F5",
  borderStrong: "#C6D3EE",
  text: "#0F1B33",
  textMute: "#5E6C87",
  textFaint: "#8C97AE",
  success: "#1E8E5A",
  successSoft: "#E4F6ED",
  warn: "#B8791F",
  warnSoft: "#FCF0DD",
  danger: "#C23B3B",
  dangerSoft: "#FBE7E7",
  white: "#FFFFFF",
};

export const FONTS = `@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=IBM+Plex+Mono:wght@400;500;600&display=swap');`;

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

export { LOGO_ICON, LOGO_WORDMARK };
