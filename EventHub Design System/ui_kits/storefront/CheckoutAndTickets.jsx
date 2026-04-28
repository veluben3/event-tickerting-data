/* global React */
const { useState, useEffect } = React;

function Checkout({ onDone, onBrowse }) {
  const [status, setStatus] = useState("PENDING"); // PENDING -> PAID
  useEffect(() => {
    const t = setTimeout(() => setStatus("PAID"), 2600);
    return () => clearTimeout(t);
  }, []);
  const map = {
    PENDING: {tone:"warning", title:"Processing payment…",
      desc:"Our payment processor is confirming your order. This usually takes a few seconds.",
      icon:"clock", color:"var(--amber-500)"},
    PAID: {tone:"success", title:"Payment successful.",
      desc:"Your ticket is confirmed. Check your email for the e-ticket.",
      icon:"check", color:"var(--green-600)"},
  };
  const v = map[status];
  return (
    <div style={{maxWidth:560, margin:"0 auto", padding:"32px 24px"}}>
      <EhCard style={{padding:28}}>
        <div style={{display:"flex", gap:14, alignItems:"flex-start", marginBottom:20}}>
          <span style={{width:44, height:44, borderRadius:"var(--radius-md)",
            background: status==="PAID" ? "var(--status-success-bg)" : "var(--status-warning-bg)",
            color:v.color, display:"flex", alignItems:"center", justifyContent:"center", flex:"0 0 44px"}}>
            <EhIcon name={v.icon} size={22} stroke={2}/>
          </span>
          <div>
            <h1 style={{margin:0, fontSize:20, fontWeight:600, color:"var(--fg-1)"}}>{v.title}</h1>
            <p style={{margin:"4px 0 0", fontSize:13, color:"var(--fg-3)", lineHeight:1.5}}>{v.desc}</p>
          </div>
        </div>

        <dl style={{margin:0, display:"flex", flexDirection:"column", gap:0, fontSize:13}}>
          {[
            ["Event", "KKR vs RCB — Opening night"],
            ["Ticket type", "Silver"],
            ["Order reference", "EH-7F2A91", true],
            ["Quantity", "2"],
            ["Amount", "₹ 8,640"],
            ["Payment provider", "mock"],
            ["Provider ref", "pi_3Oq8kL2eZvKYlo2C1ABC", true],
          ].map(([k, v, mono], i) => (
            <div key={k} style={{display:"flex", justifyContent:"space-between", gap:16,
              padding:"10px 0", borderTop: i===0 ? "1px solid var(--border-1)" : "1px solid var(--border-1)"}}>
              <dt style={{color:"var(--fg-3)"}}>{k}</dt>
              <dd style={{margin:0, color:"var(--fg-1)", fontWeight:500,
                fontFamily: mono ? "var(--font-mono)" : "inherit", textAlign:"right",
                fontVariantNumeric:"tabular-nums"}}>{v}</dd>
            </div>
          ))}
        </dl>

        <div style={{display:"flex", gap:10, marginTop:24}}>
          <EhButton variant="secondary" onClick={onDone}>View all tickets</EhButton>
          <EhButton variant="primary" onClick={onBrowse}>Keep browsing</EhButton>
        </div>
      </EhCard>
    </div>
  );
}

function MyTickets({ onOpen }) {
  const tickets = [
    {id:"t1", order:"EH-7F2A91", event:"KKR vs RCB — Opening night", venue:"Eden Gardens, Kolkata", date:"Mar 14, 2026 · 7:30 PM", type:"Silver", qty:2, amount:"₹ 8,640", status:"Paid", tone:"success"},
    {id:"t2", order:"EH-7F2A8E", event:"Fireside · Startup India Summit", venue:"Jio World Centre, Mumbai", date:"Apr 02, 2026 · 9:00 AM", type:"General Admission", qty:1, amount:"₹ 1,250", status:"Pending", tone:"warning"},
    {id:"t3", order:"EH-7F2956", event:"Kunal Kamra · Live & unfiltered", venue:"Phoenix MarketCity, Bengaluru", date:"Feb 20, 2026 · 9:00 PM", type:"General Admission", qty:2, amount:"₹ 1,800", status:"Refunded", tone:"info"},
  ];
  return (
    <div style={{maxWidth:960, margin:"0 auto", padding:"32px 24px"}}>
      <div style={{display:"flex", alignItems:"center", gap:12, marginBottom:22}}>
        <span style={{width:40, height:40, borderRadius:"var(--radius-md)", background:"var(--primary)",
          color:"#fff", display:"flex", alignItems:"center", justifyContent:"center"}}>
          <EhIcon name="ticket" size={18}/>
        </span>
        <div>
          <h1 style={{margin:0, fontSize:24, fontWeight:600, color:"var(--fg-1)", letterSpacing:"-0.01em"}}>My tickets</h1>
          <p style={{margin:"2px 0 0", fontSize:13, color:"var(--fg-3)"}}>Tracks every purchase, its ticket type, and current payment status.</p>
        </div>
      </div>
      <div style={{display:"flex", flexDirection:"column", gap:10}}>
        {tickets.map(t => (
          <EhCard key={t.id} style={{padding:18, display:"flex", alignItems:"center", gap:16, flexWrap:"wrap"}}>
            <div style={{flex:"1 1 280px", minWidth:0}}>
              <div style={{fontSize:14, fontWeight:600, color:"var(--fg-1)"}}>{t.event}</div>
              <div style={{fontSize:12, color:"var(--fg-3)", marginTop:2}}>{t.venue} · {t.date}</div>
              <div style={{display:"flex", gap:6, marginTop:8, alignItems:"center", flexWrap:"wrap"}}>
                <EhPill tone="brand">{t.type}</EhPill>
                <span style={{fontFamily:"var(--font-mono)", fontSize:11, color:"var(--fg-3)"}}>Order {t.order}</span>
              </div>
            </div>
            <div style={{fontSize:12, color:"var(--fg-3)"}}>× {t.qty}</div>
            <div style={{fontSize:14, fontWeight:600, color:"var(--fg-1)", fontVariantNumeric:"tabular-nums"}}>{t.amount}</div>
            <EhPill tone={t.tone} dot>{t.status}</EhPill>
            <EhButton variant="secondary" size="sm" onClick={onOpen}>View details</EhButton>
          </EhCard>
        ))}
      </div>
    </div>
  );
}

window.Checkout = Checkout;
window.MyTickets = MyTickets;
