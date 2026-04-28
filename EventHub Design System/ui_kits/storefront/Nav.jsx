/* global React */
const { useState } = React;

function Nav({ user, onNav, page }) {
  const [locOpen, setLocOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <header style={{
      position:"sticky", top:0, zIndex:40,
      borderBottom:"1px solid var(--border-1)", background:"rgba(255,255,255,0.9)",
      backdropFilter:"saturate(1.1) blur(8px)"
    }}>
      <div style={{maxWidth:1200, margin:"0 auto", padding:"0 24px", height:64,
        display:"flex", alignItems:"center", justifyContent:"space-between", gap:16}}>
        <div style={{display:"flex", alignItems:"center", gap:20, minWidth:0}}>
          <a href="#" onClick={(e)=>{e.preventDefault(); onNav("list");}}
             style={{display:"flex", alignItems:"center", gap:10, textDecoration:"none"}}>
            <img src="../../assets/logo-mark.svg" width="28" height="28" alt=""/>
            <span style={{fontSize:16, fontWeight:700, color:"var(--fg-1)", letterSpacing:"-0.01em"}}>EventHub</span>
          </a>
          <div style={{position:"relative"}}>
            <button onClick={()=>setLocOpen(v=>!v)} style={{
              display:"flex", alignItems:"center", gap:10, height:36, padding:"0 12px",
              background: locOpen ? "var(--bg-sunken)" : "#fff", border:"1px solid var(--border-2)",
              borderRadius:"var(--radius-md)", fontSize:13, color:"var(--fg-1)", cursor:"pointer",
              minWidth:220, fontFamily:"inherit"
            }}>
              <EhIcon name="mapPin" size={14}/>
              <span style={{flex:1, textAlign:"left", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap"}}>
                {user ? "Bandra West, Mumbai" : "Choose your location"}
              </span>
              <EhIcon name="chevDown" size={14}/>
            </button>
            {locOpen && (
              <div style={{position:"absolute", top:"calc(100% + 6px)", left:0, width:280,
                background:"#fff", border:"1px solid var(--border-1)", borderRadius:"var(--radius-md)",
                boxShadow:"var(--shadow-3)", padding:6, zIndex:50}}>
                {["Bandra West, Mumbai","Indiranagar, Bengaluru","Gurgaon Sector 29"].map((loc,i) =>(
                  <button key={loc} onClick={()=>setLocOpen(false)} style={{
                    display:"flex", alignItems:"center", justifyContent:"space-between", width:"100%",
                    padding:"10px 10px", background: i===0 ? "var(--primary-tint)" : "transparent",
                    border:"none", cursor:"pointer", borderRadius:"var(--radius-sm)", fontSize:13,
                    color:"var(--fg-1)", textAlign:"left", fontFamily:"inherit"
                  }}>{loc}{i===0 && <EhIcon name="check" size={14}/>}</button>
                ))}
              </div>
            )}
          </div>
        </div>
        <div style={{display:"flex", alignItems:"center", gap:10}}>
          {user ? (
            <>
              <button onClick={()=>onNav("tickets")} style={{
                display:"flex", alignItems:"center", gap:6, height:36, padding:"0 12px",
                background:"transparent", border:"none", fontSize:13, color:page==="tickets" ? "var(--primary)" : "var(--fg-2)",
                cursor:"pointer", fontFamily:"inherit", fontWeight:500
              }}><EhIcon name="ticket" size={14}/>My tickets</button>
              <div style={{display:"flex", alignItems:"center", gap:10, height:36, padding:"0 12px",
                border:"1px solid var(--border-1)", borderRadius:"var(--radius-md)", background:"#fff"}}>
                <span style={{width:24, height:24, borderRadius:"50%", background:"var(--primary-tint)",
                  color:"var(--blue-700)", display:"flex", alignItems:"center", justifyContent:"center",
                  fontSize:11, fontWeight:600}}>AN</span>
                <span style={{fontSize:13, color:"var(--fg-1)", fontWeight:500}}>Aarav N.</span>
              </div>
            </>
          ) : (
            <>
              <EhButton variant="ghost" onClick={()=>onNav("login")}>Sign in</EhButton>
              <EhButton variant="primary" onClick={()=>onNav("login")}>Get started</EhButton>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

window.StorefrontNav = Nav;
