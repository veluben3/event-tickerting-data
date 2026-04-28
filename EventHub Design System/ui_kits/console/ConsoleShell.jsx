/* global React */
const { useState } = React;

// Reuse primitives from storefront kit — we re-declare a minimal version inline
// to keep the console self-contained.
function Icon({ d, size=16, stroke=1.75, ...p }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor"
         strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" {...p}>{d}</svg>
  );
}
const G = {
  grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
  cal: <><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></>,
  tag: <><path d="M20.59 13.41 13.41 20.6a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><circle cx="7" cy="7" r="1.5"/></>,
  chart: <><path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  bell: <><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a2 2 0 0 0 3.4 0"/></>,
  search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></>,
  arrow: <path d="M7 17l10-10M7 7h10v10"/>,
  download: <><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></>,
  setting: <><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1A2 2 0 1 1 7 5l.1.1a1.7 1.7 0 0 0 1.8.3h0a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5h0a1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v0a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></>,
};
function pill(tone){
  const m = { success:["#ecf6ef","#1a5230","#d2ecd9","#2f8a4f"], warning:["#fbf3e4","#6e4f0a","#f5e3bf","#b5851a"], danger:["#fbecec","#6e1a16","#f6d0d0","#b4322b"], info:["#e9f3fa","#1f5e8f","#c7e1f2","#2a7bb8"], brand:["#eef4fb","#173f72","#d6e4f4","#2563a8"], neutral:["#f1f5f9","#334155","#e2e8f0","#94a3b8"] };
  return m[tone]||m.neutral;
}
function Pill({tone="neutral", dot, children}){
  const [bg,fg,bd,d]=pill(tone);
  return <span style={{display:"inline-flex",alignItems:"center",gap:6,padding:"2px 10px",borderRadius:999,fontSize:11,fontWeight:600,lineHeight:"18px",background:bg,color:fg,border:`1px solid ${bd}`}}>{dot && <span style={{width:6,height:6,borderRadius:"50%",background:d}}/>}{children}</span>;
}
function Btn({variant="primary",size="md",disabled,children,...p}){
  const S={sm:{h:28,px:10,fs:12},md:{h:36,px:14,fs:13},lg:{h:40,px:18,fs:14}}[size];
  const V={primary:{bg:"var(--primary)",fg:"#fff",bd:"transparent",h:"var(--primary-hover)"},secondary:{bg:"#fff",fg:"var(--fg-1)",bd:"var(--border-2)",h:"var(--bg-sunken)"},ghost:{bg:"transparent",fg:"var(--fg-2)",bd:"transparent",h:"var(--bg-sunken)"},danger:{bg:"var(--red-600)",fg:"#fff",bd:"transparent",h:"#6e1a16"}}[variant];
  const [h,setH]=useState(false);
  return <button disabled={disabled} onMouseEnter={()=>setH(true)} onMouseLeave={()=>setH(false)} {...p} style={{display:"inline-flex",alignItems:"center",justifyContent:"center",gap:6,height:S.h,padding:`0 ${S.px}px`,fontSize:S.fs,fontWeight:500,borderRadius:"var(--radius-md)",border:`1px solid ${V.bd}`,background:h&&!disabled?V.h:V.bg,color:V.fg,cursor:disabled?"not-allowed":"pointer",opacity:disabled?0.5:1,fontFamily:"inherit",transition:"background 120ms",...(p.style||{})}}>{children}</button>;
}

// ==========  Console Shell  ==========
function ConsoleShell({ page, onNav, children }) {
  const items = [
    {id:"dashboard", label:"Dashboard", icon:G.grid},
    {id:"events",    label:"Events",    icon:G.cal},
    {id:"sales",     label:"Sales",     icon:G.tag},
    {id:"attendees", label:"Attendees", icon:G.users},
    {id:"reports",   label:"Reports",   icon:G.chart},
  ];
  return (
    <div style={{display:"grid", gridTemplateColumns:"240px 1fr", minHeight:"100vh", background:"var(--bg-app)"}}>
      {/* Sidebar */}
      <aside style={{background:"var(--bg-inverse)", color:"var(--slate-300)", padding:"18px 0", position:"sticky", top:0, height:"100vh"}}>
        <div style={{padding:"0 20px 20px", display:"flex", alignItems:"center", gap:10, borderBottom:"1px solid var(--slate-800)", marginBottom:12}}>
          <img src="../../assets/logo-mark.svg" width="24" height="24" alt=""/>
          <div>
            <div style={{color:"#fff", fontSize:14, fontWeight:700, letterSpacing:"-0.01em"}}>EventHub</div>
            <div style={{fontSize:10, color:"var(--slate-400)", textTransform:"uppercase", letterSpacing:"0.08em", fontWeight:600}}>Console</div>
          </div>
        </div>
        <nav style={{padding:"0 8px"}}>
          {items.map(it => {
            const active = it.id === page;
            return (
              <button key={it.id} onClick={()=>onNav(it.id)} style={{
                display:"flex", alignItems:"center", gap:10, padding:"9px 12px", width:"100%",
                background: active ? "rgba(255,255,255,0.08)" : "transparent",
                color: active ? "#fff" : "var(--slate-300)",
                border:"none", borderRadius:"var(--radius-md)", cursor:"pointer",
                fontSize:13, fontFamily:"inherit", fontWeight:500, textAlign:"left",
                marginBottom:2, transition:"background 120ms, color 120ms"
              }}>
                <Icon d={it.icon} size={16} stroke={1.75}/>{it.label}
              </button>
            );
          })}
        </nav>
        <div style={{position:"absolute", bottom:18, left:0, right:0, padding:"0 12px"}}>
          <div style={{display:"flex", alignItems:"center", gap:10, padding:"10px 12px",
            background:"rgba(255,255,255,0.04)", borderRadius:"var(--radius-md)"}}>
            <span style={{width:28, height:28, borderRadius:"50%", background:"var(--blue-500)",
              color:"#fff", display:"flex", alignItems:"center", justifyContent:"center", fontSize:11, fontWeight:600}}>PM</span>
            <div style={{minWidth:0, flex:1}}>
              <div style={{fontSize:12, color:"#fff", fontWeight:600}}>Priya Menon</div>
              <div style={{fontSize:10, color:"var(--slate-400)"}}>BookMyShow Live</div>
            </div>
            <Icon d={G.setting} size={14} stroke={1.75}/>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div style={{display:"flex", flexDirection:"column", minWidth:0}}>
        <header style={{
          position:"sticky", top:0, zIndex:20, background:"rgba(255,255,255,0.9)",
          backdropFilter:"saturate(1.1) blur(8px)", borderBottom:"1px solid var(--border-1)",
          padding:"0 28px", height:56, display:"flex", alignItems:"center", justifyContent:"space-between"
        }}>
          <div style={{position:"relative", width:360}}>
            <span style={{position:"absolute", left:10, top:"50%", transform:"translateY(-50%)", color:"var(--fg-4)"}}>
              <Icon d={G.search} size={14}/>
            </span>
            <input placeholder="Search events, orders, attendees…" style={{
              width:"100%", height:34, padding:"0 10px 0 32px", fontSize:13,
              border:"1px solid var(--border-2)", borderRadius:"var(--radius-md)",
              outline:"none", background:"var(--bg-app)", fontFamily:"inherit", color:"var(--fg-1)"
            }}/>
          </div>
          <div style={{display:"flex", alignItems:"center", gap:8}}>
            <Pill tone="success" dot>All systems operational</Pill>
            <button style={{width:34, height:34, borderRadius:"var(--radius-md)", background:"transparent",
              border:"1px solid var(--border-1)", color:"var(--fg-2)", cursor:"pointer"}}>
              <Icon d={G.bell} size={15}/>
            </button>
            <Btn variant="primary" onClick={()=>onNav("create")}>
              <Icon d={G.plus} size={14}/>New event
            </Btn>
          </div>
        </header>

        <main style={{padding:"28px", flex:1}}>{children}</main>
      </div>
    </div>
  );
}

window.ConsoleShell = ConsoleShell;
window.ConsoleIcon  = Icon;
window.ConsoleG     = G;
window.ConsolePill  = Pill;
window.ConsoleBtn   = Btn;
