/* global React */
const { useState } = React;

function EventDetail({ eventId, onBuy, onBack }) {
  const event = window.EVENTS.find(e => e.id === eventId) || window.EVENTS[0];
  const ticketTypes = [
    {id:"t1", name:"General Admission", desc:"Standing, unreserved · gates open 1 hour before",  price: event.price},
    {id:"t2", name:"Silver",             desc:"Seated bowl, sections 200–300",                     price: Math.round(event.price * 1.8)},
    {id:"t3", name:"Platinum",           desc:"Lower bowl + fast-lane entry + merch voucher",      price: Math.round(event.price * 3.5)},
  ];
  const [sel, setSel] = useState("t1");
  const [qty, setQty] = useState(2);
  const tt = ticketTypes.find(t => t.id === sel);
  const total = tt.price * qty;
  const soldOut = event.left === 0;
  return (
    <div style={{maxWidth:960, margin:"0 auto", padding:"24px"}}>
      <button onClick={onBack} style={{display:"inline-flex", alignItems:"center", gap:6,
        fontSize:13, color:"var(--fg-3)", background:"transparent", border:"none", cursor:"pointer",
        padding:0, marginBottom:16, fontFamily:"inherit"}}>
        <EhIcon name="arrowLeft" size={14}/>Back to events
      </button>

      <EhCard style={{overflow:"hidden"}}>
        <div style={{height:240, background:event.grad, position:"relative"}}>
          <div style={{position:"absolute", inset:0,
            background:"radial-gradient(90% 80% at 20% 15%, rgba(255,255,255,.12), transparent 60%)"}}/>
        </div>
        <div style={{padding:"28px 32px 32px"}}>
          <div style={{display:"flex", justifyContent:"space-between", gap:24, flexWrap:"wrap", alignItems:"flex-start"}}>
            <div style={{flex:"1 1 60%", minWidth:0}}>
              <EhPill tone="brand">{event.category}</EhPill>
              <h1 style={{margin:"10px 0 6px", fontSize:28, fontWeight:600, color:"var(--fg-1)",
                letterSpacing:"-0.01em", lineHeight:1.2}}>{event.title}</h1>
              <div style={{display:"flex", alignItems:"center", gap:6, fontSize:13, color:"var(--fg-3)"}}>
                <EhIcon name="building" size={13}/> EventHub verified organizer · BookMyShow Live
              </div>
            </div>
            <div style={{textAlign:"right"}}>
              <div style={{fontSize:28, fontWeight:600, color:"var(--fg-1)", fontVariantNumeric:"tabular-nums",
                letterSpacing:"-0.01em"}}>{window.priceINR(ticketTypes[0].price)}</div>
              <div style={{fontSize:12, color:"var(--fg-3)"}}>starting price</div>
            </div>
          </div>

          <div style={{display:"grid", gridTemplateColumns:"repeat(3, 1fr)", gap:16, marginTop:24,
            paddingTop:20, borderTop:"1px solid var(--border-1)"}}>
            {[
              {icon:"calendar", label:"STARTS", value:`${event.date} · ${event.time}`},
              {icon:"mapPin",   label:"VENUE",  value:`${event.venue}, ${event.city}`},
              {icon:"users",    label:"AVAILABILITY", value:`${event.left.toLocaleString("en-IN")} of ${event.cap.toLocaleString("en-IN")} left`},
            ].map(row => (
              <div key={row.label} style={{display:"flex", gap:12, alignItems:"flex-start"}}>
                <span style={{width:32, height:32, borderRadius:"var(--radius-md)",
                  background:"var(--bg-sunken)", color:"var(--fg-2)",
                  display:"flex", alignItems:"center", justifyContent:"center", flex:"0 0 32px"}}>
                  <EhIcon name={row.icon} size={14}/>
                </span>
                <div>
                  <div style={{fontSize:10, fontWeight:600, textTransform:"uppercase",
                    letterSpacing:"0.08em", color:"var(--fg-3)"}}>{row.label}</div>
                  <div style={{fontSize:13, color:"var(--fg-1)", fontWeight:500, marginTop:2}}>{row.value}</div>
                </div>
              </div>
            ))}
          </div>

          <p style={{margin:"24px 0 0", fontSize:14, color:"var(--fg-2)", lineHeight:1.65}}>
            A full-production live event from the EventHub Live roster. Doors open one hour before showtime. No re-entry. All tickets are non-transferable and linked to a single buyer — please carry a government ID that matches the name on the booking.
          </p>

          {/* Ticket type selector */}
          <section style={{marginTop:28, padding:20, background:"var(--bg-sunken)",
            borderRadius:"var(--radius-lg)", border:"1px solid var(--border-1)"}}>
            <h2 style={{margin:"0 0 4px", fontSize:16, fontWeight:600, color:"var(--fg-1)"}}>Ticket options</h2>
            <p style={{margin:"0 0 14px", fontSize:12, color:"var(--fg-3)"}}>
              Choose the ticket price and conditions that match your booking.
            </p>
            <div style={{display:"flex", flexDirection:"column", gap:8}}>
              {ticketTypes.map(t => {
                const active = t.id === sel;
                return (
                  <button key={t.id} onClick={()=>setSel(t.id)} style={{
                    display:"flex", justifyContent:"space-between", alignItems:"flex-start",
                    padding:"14px 16px", background:"#fff",
                    border:`1px solid ${active ? "var(--primary)" : "var(--border-1)"}`,
                    boxShadow: active ? "0 0 0 3px rgba(37,99,168,0.15)" : "none",
                    borderRadius:"var(--radius-md)", cursor:"pointer", textAlign:"left",
                    fontFamily:"inherit", transition:"border-color 120ms, box-shadow 120ms"
                  }}>
                    <div style={{display:"flex", alignItems:"flex-start", gap:12}}>
                      <span style={{width:16, height:16, borderRadius:"50%", marginTop:2,
                        border:`1.5px solid ${active ? "var(--primary)" : "var(--border-2)"}`,
                        background: active ? "var(--primary)" : "#fff",
                        boxShadow: active ? "inset 0 0 0 3px #fff" : "none"}}/>
                      <div>
                        <div style={{fontSize:14, fontWeight:600, color:"var(--fg-1)"}}>{t.name}</div>
                        <div style={{fontSize:12, color:"var(--fg-3)", marginTop:2}}>{t.desc}</div>
                      </div>
                    </div>
                    <div style={{fontSize:14, fontWeight:600, color:"var(--fg-1)", fontVariantNumeric:"tabular-nums"}}>
                      {window.priceINR(t.price)}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* CTA row */}
          <div style={{display:"flex", alignItems:"center", gap:16, marginTop:24, paddingTop:20,
            borderTop:"1px solid var(--border-1)", flexWrap:"wrap"}}>
            <div style={{display:"flex", alignItems:"center", gap:8}}>
              <label style={{fontSize:12, color:"var(--fg-3)"}}>Tickets</label>
              <div style={{display:"flex", border:"1px solid var(--border-2)", borderRadius:"var(--radius-md)", overflow:"hidden"}}>
                <button onClick={()=>setQty(Math.max(1, qty-1))} style={{width:32, height:36, background:"#fff", border:"none", borderRight:"1px solid var(--border-1)", cursor:"pointer", fontSize:16, color:"var(--fg-2)"}}>−</button>
                <input value={qty} readOnly style={{width:44, height:36, textAlign:"center", border:"none", fontSize:13, fontWeight:600, color:"var(--fg-1)", fontVariantNumeric:"tabular-nums", outline:"none"}}/>
                <button onClick={()=>setQty(Math.min(10, qty+1))} style={{width:32, height:36, background:"#fff", border:"none", borderLeft:"1px solid var(--border-1)", cursor:"pointer", fontSize:16, color:"var(--fg-2)"}}>+</button>
              </div>
            </div>
            <div style={{fontSize:13, color:"var(--fg-2)"}}>
              {tt.name}: <span style={{fontWeight:600, color:"var(--fg-1)", fontVariantNumeric:"tabular-nums"}}>{window.priceINR(total)}</span>
            </div>
            <div style={{marginLeft:"auto"}}>
              <EhButton variant="primary" size="lg" disabled={soldOut} onClick={onBuy}>
                <EhIcon name="ticket" size={14}/>{soldOut ? "Sold out" : `Buy ${qty} ticket${qty>1?"s":""}`}
              </EhButton>
            </div>
          </div>
        </div>
      </EhCard>
    </div>
  );
}

window.EventDetail = EventDetail;
