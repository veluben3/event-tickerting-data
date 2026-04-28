/* global React */
const { useState } = React;

function EventsList({ onOpen }) {
  const [q, setQ] = useState("");
  const [city, setCity] = useState("");
  const [cat, setCat] = useState("");
  const cats = ["", "Music", "Sports", "Conference", "Comedy", "Festival"];
  const cities = ["", "Mumbai", "Bengaluru", "Kolkata", "Pune"];
  const filtered = window.EVENTS.filter(e =>
    (!city || e.city === city) && (!cat || e.category === cat) &&
    (!q || e.title.toLowerCase().includes(q.toLowerCase()) || e.venue.toLowerCase().includes(q.toLowerCase()))
  );
  return (
    <div>
      {/* Hero — flat navy, no gradient violet */}
      <section style={{background:"var(--bg-inverse)", color:"#fff", borderBottom:"1px solid var(--slate-800)"}}>
        <div style={{maxWidth:1200, margin:"0 auto", padding:"56px 24px 48px"}}>
          <div style={{maxWidth:680}}>
            <div style={{display:"inline-flex", alignItems:"center", gap:6, padding:"4px 10px",
              background:"rgba(255,255,255,0.08)", borderRadius:999, fontSize:11, fontWeight:600,
              color:"var(--slate-300)", textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:20}}>
              <span style={{width:6, height:6, borderRadius:"50%", background:"var(--blue-400)"}}/>
              Live · 3,814 events this month
            </div>
            <h1 style={{margin:"0 0 12px", fontSize:44, fontWeight:600, lineHeight:1.1,
              letterSpacing:"-0.02em", color:"#fff"}}>
              Events you'll actually show up for.
            </h1>
            <p style={{margin:"0 0 28px", fontSize:16, color:"var(--slate-300)", lineHeight:1.6, maxWidth:560}}>
              Concerts, conferences, sports and workshops — filtered by the city you live in and the nights you're free.
            </p>
          </div>
          {/* Filter bar */}
          <div style={{background:"#fff", border:"1px solid var(--border-1)", borderRadius:"var(--radius-lg)",
            padding:8, display:"grid", gridTemplateColumns:"1fr 180px 180px auto", gap:8, alignItems:"center",
            boxShadow:"var(--shadow-2)"}}>
            <div style={{position:"relative"}}>
              <span style={{position:"absolute", left:12, top:"50%", transform:"translateY(-50%)", color:"var(--fg-4)"}}>
                <EhIcon name="search" size={14}/>
              </span>
              <input value={q} onChange={e=>setQ(e.target.value)}
                placeholder="Search events by name, venue, or description"
                style={{height:40, width:"100%", padding:"0 12px 0 36px", fontSize:13, border:"none", outline:"none",
                  background:"transparent", fontFamily:"inherit", color:"var(--fg-1)"}}/>
            </div>
            <select value={city} onChange={e=>setCity(e.target.value)} style={{
              height:40, padding:"0 10px", fontSize:13, border:"1px solid var(--border-2)",
              borderRadius:"var(--radius-md)", background:"#fff", fontFamily:"inherit", color:"var(--fg-1)"}}>
              {cities.map(c => <option key={c} value={c}>{c || "All cities"}</option>)}
            </select>
            <select value={cat} onChange={e=>setCat(e.target.value)} style={{
              height:40, padding:"0 10px", fontSize:13, border:"1px solid var(--border-2)",
              borderRadius:"var(--radius-md)", background:"#fff", fontFamily:"inherit", color:"var(--fg-1)"}}>
              {cats.map(c => <option key={c} value={c}>{c || "All categories"}</option>)}
            </select>
            <EhButton variant="primary" size="lg">
              <EhIcon name="search" size={14}/>Search
            </EhButton>
          </div>
        </div>
      </section>

      <section style={{maxWidth:1200, margin:"0 auto", padding:"40px 24px"}}>
        <div style={{display:"flex", justifyContent:"space-between", alignItems:"baseline", marginBottom:20}}>
          <div>
            <h2 style={{margin:0, fontSize:22, fontWeight:600, color:"var(--fg-1)"}}>
              {city ? `Events in ${city}` : "Upcoming events"}
            </h2>
            <p style={{margin:"4px 0 0", fontSize:13, color:"var(--fg-3)"}}>
              {filtered.length} result{filtered.length===1?"":"s"} · sorted by date
            </p>
          </div>
          <div style={{display:"flex", gap:8, alignItems:"center"}}>
            <EhButton variant="ghost" size="sm"><EhIcon name="filter" size={13}/>More filters</EhButton>
          </div>
        </div>
        <div style={{display:"grid", gridTemplateColumns:"repeat(auto-fill, minmax(260px, 1fr))", gap:16}}>
          {filtered.map(e => <StorefrontEventCard key={e.id} event={e} onOpen={onOpen}/>)}
        </div>
      </section>
    </div>
  );
}

window.EventsList = EventsList;
