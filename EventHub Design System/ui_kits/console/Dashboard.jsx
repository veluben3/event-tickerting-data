/* global React, ConsoleIcon, ConsoleG, ConsolePill, ConsoleBtn */
const { useState: useStateD } = React;

function Stat({ label, value, delta, deltaDir }) {
  const dir = deltaDir || (String(delta).startsWith("-") ? "down" : "up");
  return (
    <div style={{background:"#fff", border:"1px solid var(--border-1)", borderRadius:"var(--radius-md)",
      padding:"16px 18px", display:"flex", flexDirection:"column", gap:6}}>
      <span style={{fontSize:11, fontWeight:600, textTransform:"uppercase", letterSpacing:"0.08em", color:"var(--fg-3)"}}>{label}</span>
      <span style={{fontSize:28, fontWeight:600, color:"var(--fg-1)", fontVariantNumeric:"tabular-nums", letterSpacing:"-0.01em"}}>{value}</span>
      {delta && (
        <span style={{fontSize:11, color:"var(--fg-3)"}}>
          <span style={{color: dir==="up" ? "var(--green-600)" : "var(--red-600)", fontWeight:600}}>
            {dir==="up" ? "▲" : "▼"} {delta}
          </span> vs previous 30d
        </span>
      )}
    </div>
  );
}

function Sparkline({ points, color = "var(--primary)" }) {
  const w=280, h=60, pad=4;
  const max = Math.max(...points), min = Math.min(...points);
  const xs = (i) => pad + (i * (w - pad*2)) / (points.length - 1);
  const ys = (v) => h - pad - ((v - min) * (h - pad*2)) / Math.max(1, (max - min));
  const d = points.map((v,i) => `${i===0?"M":"L"} ${xs(i).toFixed(1)} ${ys(v).toFixed(1)}`).join(" ");
  const dA = `${d} L ${xs(points.length-1)} ${h-pad} L ${xs(0)} ${h-pad} Z`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} style={{display:"block"}}>
      <path d={dA} fill={color} opacity="0.08"/>
      <path d={d} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

function Dashboard() {
  const events = [
    {id:"EV-0128", title:"KKR vs RCB — Opening night", city:"Kolkata", date:"Mar 14, 2026", sold:31588, cap:32000, status:"Published", tone:"brand"},
    {id:"EV-0127", title:"Fireside · Startup India Summit", city:"Mumbai", date:"Apr 02, 2026", sold:442, cap:480, status:"Published", tone:"brand"},
    {id:"EV-0126", title:"Coldplay · Music of the Spheres N2", city:"Mumbai", date:"Apr 18, 2026", sold:55000, cap:55000, status:"Sold out", tone:"neutral"},
    {id:"EV-0125", title:"Sunburn Arena ft. Martin Garrix", city:"Pune", date:"Apr 05, 2026", sold:10160, cap:12000, status:"Published", tone:"brand"},
    {id:"EV-0123", title:"NASSCOM Product Conclave '26", city:"Bengaluru", date:"May 11, 2026", sold:708, cap:800, status:"Published", tone:"brand"},
    {id:"EV-0119", title:"Winter Jazz Fest (draft)", city:"Goa", date:"Dec 12, 2026", sold:0, cap:2400, status:"Draft", tone:"neutral"},
  ];
  const sales = [
    {order:"EH-7F2A91", event:"KKR vs RCB — Opening night", buyer:"Aarav Nair", qty:2, amt:"₹ 4,800", status:"Paid", tone:"success", when:"2 min ago"},
    {order:"EH-7F2A8E", event:"Fireside · Startup India", buyer:"Zara Khan", qty:1, amt:"₹ 1,250", status:"Pending", tone:"warning", when:"4 min ago"},
    {order:"EH-7F2A82", event:"Coldplay — Mumbai N2", buyer:"Rohan Gupta", qty:4, amt:"₹ 38,000", status:"Paid", tone:"success", when:"18 min ago"},
    {order:"EH-7F2A77", event:"Kunal Kamra · Live", buyer:"Meera Patil", qty:2, amt:"₹ 1,800", status:"Failed", tone:"danger", when:"1 h ago"},
    {order:"EH-7F2A71", event:"Sunburn Arena", buyer:"Ishaan Rao", qty:3, amt:"₹ 10,500", status:"Paid", tone:"success", when:"2 h ago"},
  ];
  const trend = [8,9,11,10,13,12,14,16,15,18,22,21,24,23,27,30,29,34,33,38];
  return (
    <div style={{maxWidth:1280}}>
      <div style={{display:"flex", alignItems:"flex-end", justifyContent:"space-between", marginBottom:20}}>
        <div>
          <span style={{fontSize:11, fontWeight:600, textTransform:"uppercase", letterSpacing:"0.08em", color:"var(--fg-3)"}}>Overview</span>
          <h1 style={{margin:"2px 0 4px", fontSize:24, fontWeight:600, color:"var(--fg-1)", letterSpacing:"-0.01em"}}>Organizer dashboard</h1>
          <p style={{margin:0, fontSize:13, color:"var(--fg-3)"}}>Manage your listings and track sales across all live events.</p>
        </div>
        <div style={{display:"flex", gap:8}}>
          <ConsoleBtn variant="secondary" size="md"><ConsoleIcon d={ConsoleG.download} size={13}/>Export</ConsoleBtn>
        </div>
      </div>

      {/* KPI row */}
      <div style={{display:"grid", gridTemplateColumns:"repeat(4, 1fr)", gap:14, marginBottom:20}}>
        <Stat label="Live events" value="24" delta="3" deltaDir="up"/>
        <Stat label="Tickets sold (30d)" value="3,814" delta="12.4%" deltaDir="up"/>
        <Stat label="Revenue (30d)" value="₹ 12.4L" delta="2.1%" deltaDir="down"/>
        <Stat label="Avg. fill rate" value="87.3%" delta="1.4%" deltaDir="up"/>
      </div>

      {/* Chart + small cards */}
      <div style={{display:"grid", gridTemplateColumns:"2fr 1fr", gap:14, marginBottom:20}}>
        <div style={{background:"#fff", border:"1px solid var(--border-1)", borderRadius:"var(--radius-md)", padding:"16px 18px"}}>
          <div style={{display:"flex", justifyContent:"space-between", alignItems:"baseline", marginBottom:12}}>
            <div>
              <span style={{fontSize:11, fontWeight:600, textTransform:"uppercase", letterSpacing:"0.08em", color:"var(--fg-3)"}}>Sales · last 20 days</span>
              <div style={{fontSize:20, fontWeight:600, color:"var(--fg-1)", fontVariantNumeric:"tabular-nums", marginTop:2}}>3,814 tickets</div>
            </div>
            <ConsolePill tone="brand">Daily</ConsolePill>
          </div>
          <Sparkline points={trend}/>
        </div>
        <div style={{background:"#fff", border:"1px solid var(--border-1)", borderRadius:"var(--radius-md)", padding:"16px 18px"}}>
          <span style={{fontSize:11, fontWeight:600, textTransform:"uppercase", letterSpacing:"0.08em", color:"var(--fg-3)"}}>Top category</span>
          <div style={{fontSize:20, fontWeight:600, color:"var(--fg-1)", marginTop:2}}>Sports</div>
          <div style={{fontSize:12, color:"var(--fg-3)", marginTop:4}}>54% of revenue · 8 active events</div>
          <div style={{marginTop:14, display:"flex", flexDirection:"column", gap:6, fontSize:12}}>
            {[["Sports",54],["Music",22],["Conference",14],["Comedy",6],["Other",4]].map(([k,v])=>(
              <div key={k} style={{display:"flex", alignItems:"center", gap:8}}>
                <span style={{flex:"0 0 80px", color:"var(--fg-2)"}}>{k}</span>
                <span style={{flex:1, height:6, background:"var(--bg-sunken)", borderRadius:3, overflow:"hidden"}}>
                  <span style={{display:"block", width:`${v}%`, height:"100%", background:"var(--primary)"}}/>
                </span>
                <span style={{width:32, textAlign:"right", color:"var(--fg-2)", fontVariantNumeric:"tabular-nums"}}>{v}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Events table */}
      <section style={{background:"#fff", border:"1px solid var(--border-1)", borderRadius:"var(--radius-md)", overflow:"hidden", marginBottom:20}}>
        <div style={{padding:"14px 18px", borderBottom:"1px solid var(--border-1)", display:"flex", justifyContent:"space-between", alignItems:"center"}}>
          <div>
            <h2 style={{margin:0, fontSize:15, fontWeight:600, color:"var(--fg-1)"}}>Your events</h2>
            <div style={{fontSize:12, color:"var(--fg-3)", marginTop:2}}>{events.length} total · sorted by date</div>
          </div>
          <ConsoleBtn variant="ghost" size="sm">View all</ConsoleBtn>
        </div>
        <table style={{width:"100%", borderCollapse:"collapse", fontSize:13}}>
          <thead>
            <tr style={{background:"var(--bg-subtle)"}}>
              {["ID","Event","City","Date","Sold","Status"].map((h,i)=>(
                <th key={h} style={{textAlign: i>3 && i<5 ? "right" : "left", padding:"10px 18px", fontSize:11, fontWeight:600, textTransform:"uppercase", letterSpacing:"0.08em", color:"var(--fg-3)", borderBottom:"1px solid var(--border-1)"}}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {events.map(e => (
              <tr key={e.id} style={{borderBottom:"1px solid var(--border-1)"}}>
                <td style={{padding:"12px 18px", fontFamily:"var(--font-mono)", color:"var(--fg-2)", fontSize:12}}>{e.id}</td>
                <td style={{padding:"12px 18px", color:"var(--fg-1)", fontWeight:500}}>{e.title}</td>
                <td style={{padding:"12px 18px", color:"var(--fg-2)"}}>{e.city}</td>
                <td style={{padding:"12px 18px", color:"var(--fg-2)"}}>{e.date}</td>
                <td style={{padding:"12px 18px", textAlign:"right", color:"var(--fg-1)", fontVariantNumeric:"tabular-nums", fontWeight:500}}>{e.sold.toLocaleString("en-IN")}/{e.cap.toLocaleString("en-IN")}</td>
                <td style={{padding:"12px 18px"}}><ConsolePill tone={e.status==="Draft"?"neutral":e.status==="Sold out"?"info":"success"} dot>{e.status}</ConsolePill></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Recent sales */}
      <section style={{background:"#fff", border:"1px solid var(--border-1)", borderRadius:"var(--radius-md)", overflow:"hidden"}}>
        <div style={{padding:"14px 18px", borderBottom:"1px solid var(--border-1)"}}>
          <h2 style={{margin:0, fontSize:15, fontWeight:600, color:"var(--fg-1)"}}>Recent ticket sales</h2>
          <div style={{fontSize:12, color:"var(--fg-3)", marginTop:2}}>Auto-refreshes every 5 seconds.</div>
        </div>
        <table style={{width:"100%", borderCollapse:"collapse", fontSize:13}}>
          <thead>
            <tr style={{background:"var(--bg-subtle)"}}>
              {["Order","Event","Buyer","Qty","Amount","Status","When"].map((h,i)=>(
                <th key={h} style={{textAlign: i>=3 && i<=4 ? "right" : "left", padding:"10px 18px", fontSize:11, fontWeight:600, textTransform:"uppercase", letterSpacing:"0.08em", color:"var(--fg-3)", borderBottom:"1px solid var(--border-1)"}}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sales.map(s => (
              <tr key={s.order} style={{borderBottom:"1px solid var(--border-1)"}}>
                <td style={{padding:"12px 18px", fontFamily:"var(--font-mono)", color:"var(--fg-2)", fontSize:12}}>{s.order}</td>
                <td style={{padding:"12px 18px", color:"var(--fg-1)"}}>{s.event}</td>
                <td style={{padding:"12px 18px", color:"var(--fg-2)"}}>{s.buyer}</td>
                <td style={{padding:"12px 18px", textAlign:"right", color:"var(--fg-1)", fontVariantNumeric:"tabular-nums"}}>{s.qty}</td>
                <td style={{padding:"12px 18px", textAlign:"right", color:"var(--fg-1)", fontVariantNumeric:"tabular-nums", fontWeight:500}}>{s.amt}</td>
                <td style={{padding:"12px 18px"}}><ConsolePill tone={s.tone} dot>{s.status}</ConsolePill></td>
                <td style={{padding:"12px 18px", color:"var(--fg-3)", fontSize:12}}>{s.when}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

window.ConsoleDashboard = Dashboard;
