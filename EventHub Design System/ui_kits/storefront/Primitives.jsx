/* global React */
const { useState } = React;

// ==========  Icon helpers (Lucide-style inline SVG)  ==========
const Icon = ({ d, size = 16, stroke = 1.75, ...p }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor"
       strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" {...p}>{d}</svg>
);
const icons = {
  calendar: <><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></>,
  mapPin:   <><path d="M12 22s7-6 7-12a7 7 0 1 0-14 0c0 6 7 12 7 12z"/><circle cx="12" cy="10" r="3"/></>,
  search:   <><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></>,
  ticket:   <><path d="M4 10V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v3M4 14v3a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-3M4 10h16M4 14h16"/></>,
  chevDown: <path d="m6 9 6 6 6-6"/>,
  filter:   <path d="M3 6h18M7 12h10M10 18h4"/>,
  clock:    <><circle cx="12" cy="12" r="10"/><path d="M12 7v5l3 2"/></>,
  check:    <path d="M20 6 9 17l-5-5"/>,
  users:    <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
  building: <><path d="M3 21V7l9-4 9 4v14"/><path d="M9 21v-6h6v6"/></>,
  alert:    <><path d="M10.3 3.86 1.82 18.27a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.7 3.86a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></>,
  xCircle:  <><circle cx="12" cy="12" r="10"/><path d="M15 9l-6 6M9 9l6 6"/></>,
  tag:      <><path d="M20.59 13.41 13.41 20.6a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><circle cx="7" cy="7" r="1.5"/></>,
  arrowLeft:<path d="M19 12H5M12 19l-7-7 7-7"/>,
  sparkles: <><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/></>,
};
window.EhIcon = ({ name, ...p }) => <Icon d={icons[name]} {...p} />;

// ==========  Pill / Badge  ==========
window.EhPill = ({ tone = "neutral", dot, children }) => {
  const toneMap = {
    success: ["#ecf6ef", "#1a5230", "#d2ecd9", "#2f8a4f"],
    warning: ["#fbf3e4", "#6e4f0a", "#f5e3bf", "#b5851a"],
    danger:  ["#fbecec", "#6e1a16", "#f6d0d0", "#b4322b"],
    info:    ["#e9f3fa", "#1f5e8f", "#c7e1f2", "#2a7bb8"],
    brand:   ["#eef4fb", "#173f72", "#d6e4f4", "#2563a8"],
    neutral: ["#f1f5f9", "#334155", "#e2e8f0", "#94a3b8"],
  };
  const [bg, fg, bd, d] = toneMap[tone] || toneMap.neutral;
  return (
    <span style={{display:"inline-flex", alignItems:"center", gap:6, padding:"2px 10px",
      borderRadius:999, fontSize:11, fontWeight:600, lineHeight:"18px",
      background:bg, color:fg, border:`1px solid ${bd}`}}>
      {dot && <span style={{width:6, height:6, borderRadius:"50%", background:d}}/>}
      {children}
    </span>
  );
};

// ==========  Button  ==========
window.EhButton = ({ variant = "primary", size = "md", disabled, children, ...p }) => {
  const sizes = { sm: {h:28, px:10, fs:12}, md: {h:36, px:14, fs:13}, lg: {h:40, px:18, fs:14} };
  const s = sizes[size];
  const variants = {
    primary:   {bg:"var(--primary)", fg:"#fff", bd:"transparent", h:"var(--primary-hover)"},
    secondary: {bg:"#fff", fg:"var(--fg-1)", bd:"var(--border-2)", h:"var(--bg-sunken)"},
    ghost:     {bg:"transparent", fg:"var(--fg-2)", bd:"transparent", h:"var(--bg-sunken)"},
    danger:    {bg:"var(--red-600)", fg:"#fff", bd:"transparent", h:"#6e1a16"},
  };
  const v = variants[variant];
  const [hov, setHov] = useState(false);
  return (
    <button {...p} disabled={disabled} onMouseEnter={()=>setHov(true)} onMouseLeave={()=>setHov(false)}
      style={{
        display:"inline-flex", alignItems:"center", justifyContent:"center", gap:6,
        height:s.h, padding:`0 ${s.px}px`, fontSize:s.fs, fontWeight:500,
        borderRadius:"var(--radius-md)", border:`1px solid ${v.bd}`,
        background: hov && !disabled ? v.h : v.bg, color:v.fg,
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1,
        transition:"background 120ms, color 120ms, border-color 120ms",
        fontFamily:"inherit", ...(p.style||{})
      }}>{children}</button>
  );
};

// ==========  Card wrapper  ==========
window.EhCard = ({ children, style, ...p }) => (
  <div {...p} style={{background:"#fff", border:"1px solid var(--border-1)",
    borderRadius:"var(--radius-lg)", boxShadow:"var(--shadow-2)", ...(style||{})}}>{children}</div>
);

// ==========  Input  ==========
window.EhInput = ({ label, hint, error, icon, ...p }) => {
  const [focus, setFocus] = useState(false);
  return (
    <div style={{display:"flex", flexDirection:"column", gap:6}}>
      {label && <label style={{fontSize:12, fontWeight:500, color:"var(--fg-1)"}}>{label}</label>}
      <div style={{position:"relative"}}>
        {icon && <span style={{position:"absolute", left:10, top:"50%", transform:"translateY(-50%)", color:"var(--fg-4)"}}>{icon}</span>}
        <input {...p}
          onFocus={(e)=>{setFocus(true); p.onFocus && p.onFocus(e);}}
          onBlur={(e)=>{setFocus(false); p.onBlur && p.onBlur(e);}}
          style={{
            height:36, width:"100%", padding: icon ? "0 10px 0 32px" : "0 10px",
            font:"inherit", fontSize:13, color:"var(--fg-1)", background:"#fff",
            border: `1px solid ${error ? "var(--red-500)" : focus ? "var(--blue-500)" : "var(--border-2)"}`,
            borderRadius:"var(--radius-md)", outline:"none",
            boxShadow: focus ? "var(--shadow-focus)" : "none",
            transition:"border-color 120ms, box-shadow 120ms", boxSizing:"border-box",
          }}/>
      </div>
      {error && <span style={{fontSize:11, color:"var(--red-600)"}}>{error}</span>}
      {hint && !error && <span style={{fontSize:11, color:"var(--fg-3)"}}>{hint}</span>}
    </div>
  );
};

Object.assign(window, { EhIcon: window.EhIcon, EhPill: window.EhPill, EhButton: window.EhButton, EhCard: window.EhCard, EhInput: window.EhInput });
