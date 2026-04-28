/* global React */
const { useState } = React;

const EVENTS = [
  {id:"e1", title:"KKR vs RCB — Opening night", category:"Sports", city:"Kolkata", venue:"Eden Gardens", date:"Mar 14, 2026", time:"7:30 PM", price:2400, left:412, cap:32000, grad:"linear-gradient(135deg,#132f55,#1d4e8c)"},
  {id:"e2", title:"Fireside · Startup India Summit", category:"Conference", city:"Mumbai", venue:"Jio World Centre", date:"Apr 02, 2026", time:"9:00 AM", price:1250, left:38, cap:480, grad:"linear-gradient(135deg,#334155,#0f172a)"},
  {id:"e3", title:"Coldplay — Music of the Spheres, Night 2", category:"Music", city:"Mumbai", venue:"DY Patil Stadium", date:"Apr 18, 2026", time:"8:00 PM", price:9500, left:0, cap:55000, grad:"linear-gradient(135deg,#1d4e8c,#2a7bb8)"},
  {id:"e4", title:"Kunal Kamra · Live & unfiltered", category:"Comedy", city:"Bengaluru", venue:"Phoenix MarketCity", date:"Mar 22, 2026", time:"9:00 PM", price:900, left:76, cap:600, grad:"linear-gradient(135deg,#475569,#1e293b)"},
  {id:"e5", title:"Sunburn Arena ft. Martin Garrix", category:"Festival", city:"Pune", venue:"Hinjewadi Grounds", date:"Apr 05, 2026", time:"6:00 PM", price:3500, left:1840, cap:12000, grad:"linear-gradient(135deg,#132f55,#334155)"},
  {id:"e6", title:"NASSCOM Product Conclave '26", category:"Conference", city:"Bengaluru", venue:"The Leela Palace", date:"May 11, 2026", time:"9:00 AM", price:7500, left:92, cap:800, grad:"linear-gradient(135deg,#0f2340,#173f72)"},
];
window.EVENTS = EVENTS;
window.priceINR = (p) => `₹ ${p.toLocaleString("en-IN")}`;

function EventCard({ event, onOpen }) {
  const [hov, setHov] = useState(false);
  const soldOut = event.left === 0;
  return (
    <div onClick={()=>onOpen(event.id)}
      onMouseEnter={()=>setHov(true)} onMouseLeave={()=>setHov(false)}
      style={{
        background:"#fff", border:"1px solid var(--border-1)",
        borderRadius:"var(--radius-lg)", overflow:"hidden", cursor:"pointer",
        boxShadow: hov ? "var(--shadow-3)" : "var(--shadow-2)",
        transition:"box-shadow 120ms, transform 120ms",
        transform: hov ? "translateY(-1px)" : "none", display:"flex", flexDirection:"column",
      }}>
      <div style={{height:140, background:event.grad, position:"relative"}}>
        <div style={{position:"absolute", inset:0,
          background:"radial-gradient(80% 80% at 30% 20%, rgba(255,255,255,.08), transparent 60%)"}}/>
        {soldOut && (
          <div style={{position:"absolute", top:10, right:10}}>
            <EhPill tone="danger" dot>Sold out</EhPill>
          </div>
        )}
      </div>
      <div style={{padding:16, display:"flex", flexDirection:"column", gap:8, flex:1}}>
        <div style={{display:"flex", alignItems:"center", gap:8, fontSize:11, color:"var(--fg-3)"}}>
          <EhPill tone="brand">{event.category}</EhPill>
          <span>{event.date}</span>
        </div>
        <h3 style={{margin:0, fontSize:15, fontWeight:600, color:"var(--fg-1)", lineHeight:1.3}}>{event.title}</h3>
        <div style={{display:"flex", alignItems:"center", gap:6, fontSize:12, color:"var(--fg-3)"}}>
          <EhIcon name="mapPin" size={12}/>{event.venue}, {event.city}
        </div>
        <div style={{display:"flex", alignItems:"center", gap:6, fontSize:12, color:"var(--fg-3)"}}>
          <EhIcon name="clock" size={12}/>{event.time}
        </div>
        <div style={{display:"flex", justifyContent:"space-between", alignItems:"center",
          paddingTop:10, borderTop:"1px solid var(--border-1)", marginTop:"auto"}}>
          <span style={{fontSize:15, fontWeight:600, color:"var(--fg-1)", fontVariantNumeric:"tabular-nums"}}>
            {priceINR(event.price)}
          </span>
          <span style={{fontSize:11, color: soldOut ? "var(--red-600)" : "var(--fg-3)"}}>
            {soldOut ? "0 left" : `${event.left.toLocaleString("en-IN")} left`}
          </span>
        </div>
      </div>
    </div>
  );
}

window.StorefrontEventCard = EventCard;
