/* global React, ConsoleIcon, ConsoleG, ConsoleBtn */
function CreateEvent({ onCancel, onCreate }) {
  return (
    <div style={{maxWidth:880}}>
      <div style={{marginBottom:20}}>
        <span style={{fontSize:11, fontWeight:600, textTransform:"uppercase", letterSpacing:"0.08em", color:"var(--fg-3)"}}>Events · New</span>
        <h1 style={{margin:"2px 0 4px", fontSize:24, fontWeight:600, color:"var(--fg-1)", letterSpacing:"-0.01em"}}>Create a new event</h1>
        <p style={{margin:0, fontSize:13, color:"var(--fg-3)"}}>Listings appear on the storefront within 2 minutes of publishing.</p>
      </div>

      <div style={{display:"grid", gridTemplateColumns:"1fr 280px", gap:18}}>
        <div style={{background:"#fff", border:"1px solid var(--border-1)", borderRadius:"var(--radius-md)", padding:"22px 24px"}}>
          <Section title="Basics">
            <Field label="Event title" hint="Shown to buyers. Keep under 60 characters.">
              <Input defaultValue="Fireside · Startup India Summit '26"/>
            </Field>
            <div style={{display:"grid", gridTemplateColumns:"1fr 1fr", gap:12}}>
              <Field label="Category"><Select options={["Sports","Music","Conference","Comedy","Workshop","Theatre"]} value="Conference"/></Field>
              <Field label="Visibility"><Select options={["Public","Unlisted","Private"]} value="Public"/></Field>
            </div>
            <Field label="Short description" hint="Appears under the title in search results.">
              <Textarea defaultValue="A closed-door evening for founders, operators and early-stage investors. Expect 8 sharp talks and 1 long dinner."/>
            </Field>
          </Section>

          <Divider/>

          <Section title="Schedule & venue">
            <div style={{display:"grid", gridTemplateColumns:"1fr 1fr", gap:12}}>
              <Field label="Starts at"><Input type="datetime-local" defaultValue="2026-04-02T18:30"/></Field>
              <Field label="Ends at"><Input type="datetime-local" defaultValue="2026-04-02T22:00"/></Field>
            </div>
            <Field label="Venue name"><Input defaultValue="Jio World Convention Centre"/></Field>
            <div style={{display:"grid", gridTemplateColumns:"2fr 1fr", gap:12}}>
              <Field label="Address"><Input defaultValue="G Block BKC, Bandra East"/></Field>
              <Field label="City"><Select options={["Mumbai","Bengaluru","Delhi","Pune","Kolkata","Chennai","Hyderabad"]} value="Mumbai"/></Field>
            </div>
          </Section>

          <Divider/>

          <Section title="Ticketing">
            <TicketRow name="Early bird" price="₹ 1,250" qty="200" tone="success"/>
            <TicketRow name="Standard"   price="₹ 1,800" qty="240" tone="brand"/>
            <TicketRow name="VIP"        price="₹ 4,500" qty="40"  tone="warning"/>
            <button style={{
              display:"inline-flex", alignItems:"center", gap:6,
              padding:"10px 14px", fontSize:13, fontWeight:500,
              background:"transparent", color:"var(--primary)",
              border:"1px dashed var(--border-3)", borderRadius:"var(--radius-md)",
              cursor:"pointer", fontFamily:"inherit", marginTop:8
            }}>
              <ConsoleIcon d={ConsoleG.plus} size={14}/>Add ticket type
            </button>
          </Section>
        </div>

        {/* Right rail */}
        <aside style={{display:"flex", flexDirection:"column", gap:14}}>
          <div style={{background:"#fff", border:"1px solid var(--border-1)", borderRadius:"var(--radius-md)", padding:"16px 18px"}}>
            <span style={{fontSize:11, fontWeight:600, textTransform:"uppercase", letterSpacing:"0.08em", color:"var(--fg-3)"}}>Publishing</span>
            <p style={{margin:"10px 0 14px", fontSize:12, color:"var(--fg-2)", lineHeight:1.55}}>
              Draft listings are only visible to your team. Publish to start selling. You can unlist anytime.
            </p>
            <ConsoleBtn variant="primary" size="md" style={{width:"100%"}} onClick={onCreate}>Publish event</ConsoleBtn>
            <ConsoleBtn variant="secondary" size="md" style={{width:"100%", marginTop:8}}>Save draft</ConsoleBtn>
            <ConsoleBtn variant="ghost" size="md" style={{width:"100%", marginTop:4}} onClick={onCancel}>Cancel</ConsoleBtn>
          </div>

          <div style={{background:"var(--bg-subtle)", border:"1px solid var(--border-1)", borderRadius:"var(--radius-md)", padding:"14px 16px"}}>
            <span style={{fontSize:11, fontWeight:600, textTransform:"uppercase", letterSpacing:"0.08em", color:"var(--fg-3)"}}>Fees</span>
            <ul style={{margin:"10px 0 0", padding:0, listStyle:"none", fontSize:12, color:"var(--fg-2)", display:"flex", flexDirection:"column", gap:6}}>
              <li style={{display:"flex", justifyContent:"space-between"}}><span>Platform fee</span><span style={{fontVariantNumeric:"tabular-nums"}}>2.5% + ₹10</span></li>
              <li style={{display:"flex", justifyContent:"space-between"}}><span>Payment gateway</span><span style={{fontVariantNumeric:"tabular-nums"}}>1.9%</span></li>
              <li style={{display:"flex", justifyContent:"space-between", borderTop:"1px solid var(--border-1)", paddingTop:6, marginTop:2}}><span style={{color:"var(--fg-1)", fontWeight:600}}>You receive</span><span style={{fontVariantNumeric:"tabular-nums", fontWeight:600, color:"var(--fg-1)"}}>95.6%</span></li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div>
      <h3 style={{margin:"0 0 14px", fontSize:13, fontWeight:600, textTransform:"uppercase", letterSpacing:"0.06em", color:"var(--fg-2)"}}>{title}</h3>
      <div style={{display:"flex", flexDirection:"column", gap:14}}>{children}</div>
    </div>
  );
}
function Divider() { return <hr style={{border:"none", borderTop:"1px solid var(--border-1)", margin:"22px 0"}}/>; }
function Field({ label, hint, children }) {
  return (
    <label style={{display:"flex", flexDirection:"column", gap:6}}>
      <span style={{fontSize:12, fontWeight:600, color:"var(--fg-2)"}}>{label}</span>
      {children}
      {hint && <span style={{fontSize:11, color:"var(--fg-3)"}}>{hint}</span>}
    </label>
  );
}
function Input(p) {
  return <input {...p} style={{height:36, padding:"0 12px", fontSize:13, border:"1px solid var(--border-2)",
    borderRadius:"var(--radius-md)", background:"#fff", outline:"none", fontFamily:"inherit", color:"var(--fg-1)", ...p.style}}/>;
}
function Textarea(p) {
  return <textarea rows={3} {...p} style={{padding:"10px 12px", fontSize:13, border:"1px solid var(--border-2)",
    borderRadius:"var(--radius-md)", background:"#fff", outline:"none", fontFamily:"inherit", color:"var(--fg-1)", resize:"vertical"}}/>;
}
function Select({ options, value }) {
  return (
    <select defaultValue={value} style={{height:36, padding:"0 10px", fontSize:13, border:"1px solid var(--border-2)",
      borderRadius:"var(--radius-md)", background:"#fff", outline:"none", fontFamily:"inherit", color:"var(--fg-1)"}}>
      {options.map(o => <option key={o}>{o}</option>)}
    </select>
  );
}
function TicketRow({ name, price, qty }) {
  return (
    <div style={{display:"grid", gridTemplateColumns:"1.4fr 1fr 1fr 28px", gap:10, padding:"10px 12px",
      border:"1px solid var(--border-1)", borderRadius:"var(--radius-md)", background:"var(--bg-subtle)"}}>
      <Input defaultValue={name} style={{height:32, background:"#fff"}}/>
      <Input defaultValue={price} style={{height:32, background:"#fff", fontVariantNumeric:"tabular-nums"}}/>
      <Input defaultValue={qty} style={{height:32, background:"#fff", fontVariantNumeric:"tabular-nums"}}/>
      <button style={{width:28, height:32, border:"1px solid var(--border-2)", borderRadius:"var(--radius-sm)",
        background:"#fff", color:"var(--fg-3)", cursor:"pointer"}}>×</button>
    </div>
  );
}

window.ConsoleCreateEvent = CreateEvent;
