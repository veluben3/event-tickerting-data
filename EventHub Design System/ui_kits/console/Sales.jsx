/* global React, ConsolePill */
function Sales() {
  const rows = [
    {id:"EH-7F2A91", event:"KKR vs RCB — Opening night",     buyer:"Aarav Nair",     qty:2, amt:"₹ 4,800",  method:"UPI",     status:"Paid",      tone:"success", when:"Mar 03, 2026 · 14:22"},
    {id:"EH-7F2A8E", event:"Fireside · Startup India",       buyer:"Zara Khan",      qty:1, amt:"₹ 1,250",  method:"Card",    status:"Pending",   tone:"warning", when:"Mar 03, 2026 · 14:20"},
    {id:"EH-7F2A82", event:"Coldplay — Mumbai N2",           buyer:"Rohan Gupta",    qty:4, amt:"₹ 38,000", method:"Netbanking",status:"Paid",    tone:"success", when:"Mar 03, 2026 · 14:06"},
    {id:"EH-7F2A77", event:"Kunal Kamra · Live",             buyer:"Meera Patil",    qty:2, amt:"₹ 1,800",  method:"Card",    status:"Failed",    tone:"danger",  when:"Mar 03, 2026 · 13:14"},
    {id:"EH-7F2A71", event:"Sunburn Arena",                  buyer:"Ishaan Rao",     qty:3, amt:"₹ 10,500", method:"UPI",     status:"Paid",      tone:"success", when:"Mar 03, 2026 · 12:41"},
    {id:"EH-7F2A6A", event:"NASSCOM Product Conclave",       buyer:"Aditi Verma",    qty:1, amt:"₹ 9,500",  method:"Card",    status:"Paid",      tone:"success", when:"Mar 03, 2026 · 11:58"},
    {id:"EH-7F2A5D", event:"Coldplay — Mumbai N2",           buyer:"Dev Iyer",       qty:2, amt:"₹ 19,000", method:"UPI",     status:"Refunded",  tone:"info",    when:"Mar 03, 2026 · 11:12"},
    {id:"EH-7F2A4C", event:"KKR vs RCB — Opening night",     buyer:"Sneha Bhatt",    qty:6, amt:"₹ 14,400", method:"Card",    status:"Paid",      tone:"success", when:"Mar 03, 2026 · 10:48"},
    {id:"EH-7F2A41", event:"Sunburn Arena",                  buyer:"Kabir Malhotra", qty:1, amt:"₹ 3,500",  method:"UPI",     status:"Cancelled", tone:"neutral", when:"Mar 03, 2026 · 10:17"},
  ];
  const totals = [
    ["Gross revenue", "₹ 1,02,750"], ["Tickets", "22"], ["Refunded", "₹ 19,000"], ["Net revenue", "₹ 83,750"],
  ];
  return (
    <div style={{maxWidth:1280}}>
      <div style={{marginBottom:20}}>
        <span style={{fontSize:11, fontWeight:600, textTransform:"uppercase", letterSpacing:"0.08em", color:"var(--fg-3)"}}>Sales</span>
        <h1 style={{margin:"2px 0 4px", fontSize:24, fontWeight:600, color:"var(--fg-1)", letterSpacing:"-0.01em"}}>Ticket sales ledger</h1>
        <p style={{margin:0, fontSize:13, color:"var(--fg-3)"}}>All orders across your events. Settled to payout account every Tuesday.</p>
      </div>

      <div style={{display:"grid", gridTemplateColumns:"repeat(4, 1fr)", gap:14, marginBottom:20}}>
        {totals.map(([l,v]) => (
          <div key={l} style={{background:"#fff", border:"1px solid var(--border-1)", borderRadius:"var(--radius-md)", padding:"14px 16px"}}>
            <div style={{fontSize:11, fontWeight:600, textTransform:"uppercase", letterSpacing:"0.08em", color:"var(--fg-3)"}}>{l}</div>
            <div style={{fontSize:22, fontWeight:600, color:"var(--fg-1)", marginTop:4, fontVariantNumeric:"tabular-nums"}}>{v}</div>
          </div>
        ))}
      </div>

      <section style={{background:"#fff", border:"1px solid var(--border-1)", borderRadius:"var(--radius-md)", overflow:"hidden"}}>
        <div style={{padding:"14px 18px", borderBottom:"1px solid var(--border-1)", display:"flex", gap:8, alignItems:"center"}}>
          <input placeholder="Filter by order ID, event, buyer…" style={{flex:1, height:32, padding:"0 10px", fontSize:13,
            border:"1px solid var(--border-2)", borderRadius:"var(--radius-md)", outline:"none", fontFamily:"inherit"}}/>
          {["All","Paid","Pending","Failed","Refunded"].map((f,i)=>(
            <button key={f} style={{padding:"6px 12px", fontSize:12, fontWeight:500, borderRadius:"var(--radius-md)",
              border:`1px solid ${i===0?"var(--primary)":"var(--border-2)"}`, background:i===0?"var(--blue-50)":"#fff",
              color:i===0?"var(--primary)":"var(--fg-2)", cursor:"pointer", fontFamily:"inherit"}}>{f}</button>
          ))}
        </div>
        <table style={{width:"100%", borderCollapse:"collapse", fontSize:13}}>
          <thead>
            <tr style={{background:"var(--bg-subtle)"}}>
              {["Order","Event","Buyer","Qty","Method","Amount","Status","When"].map((h,i)=>(
                <th key={h} style={{textAlign:(i===3||i===5)?"right":"left", padding:"10px 18px", fontSize:11, fontWeight:600,
                  textTransform:"uppercase", letterSpacing:"0.08em", color:"var(--fg-3)", borderBottom:"1px solid var(--border-1)"}}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id} style={{borderBottom:"1px solid var(--border-1)"}}>
                <td style={{padding:"12px 18px", fontFamily:"var(--font-mono)", color:"var(--fg-2)", fontSize:12}}>{r.id}</td>
                <td style={{padding:"12px 18px", color:"var(--fg-1)"}}>{r.event}</td>
                <td style={{padding:"12px 18px", color:"var(--fg-2)"}}>{r.buyer}</td>
                <td style={{padding:"12px 18px", textAlign:"right", color:"var(--fg-1)", fontVariantNumeric:"tabular-nums"}}>{r.qty}</td>
                <td style={{padding:"12px 18px", color:"var(--fg-2)"}}>{r.method}</td>
                <td style={{padding:"12px 18px", textAlign:"right", color:"var(--fg-1)", fontVariantNumeric:"tabular-nums", fontWeight:500}}>{r.amt}</td>
                <td style={{padding:"12px 18px"}}><ConsolePill tone={r.tone} dot>{r.status}</ConsolePill></td>
                <td style={{padding:"12px 18px", color:"var(--fg-3)", fontSize:12}}>{r.when}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

window.ConsoleSales = Sales;
