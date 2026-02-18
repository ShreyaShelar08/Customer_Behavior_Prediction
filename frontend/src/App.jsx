import { useState, useEffect, useCallback } from "react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  ScatterChart, Scatter, LineChart, Line, PieChart, Pie, Cell,
  CartesianGrid, Legend, RadarChart, Radar, PolarGrid,
  PolarAngleAxis, PolarRadiusAxis,
} from "recharts";

// ─── CONFIG ───────────────────────────────────────────────────────────────────
const API = "http://localhost:5000/api";

// ─── DESIGN TOKENS ────────────────────────────────────────────────────────────
const T = {
  navy:   "#0A1628",
  ink:    "#0F2044",
  card:   "#111C33",
  border: "#1E2F4D",
  accent: "#00D4FF",
  green:  "#00E5A0",
  amber:  "#FFB547",
  red:    "#FF5C7A",
  purple: "#A78BFA",
  text:   "#E2EAF8",
  muted:  "#5F7AA8",
  high:   "#FFD700",
  med:    "#00D4FF",
  low:    "#FF5C7A",
};

const SEG_COLOR = { High: T.high, Medium: T.med, Low: T.low };
const PALETTE = [T.accent, T.green, T.amber, T.purple, T.red];

// ─── HELPERS ──────────────────────────────────────────────────────────────────
const useFetch = (url) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  useEffect(() => {
    fetch(url)
      .then((r) => r.json())
      .then((d) => { setData(d); setLoading(false); })
      .catch((e) => { setError(e.message); setLoading(false); });
  }, [url]);
  return { data, loading, error };
};

// ─── SMALL COMPONENTS ─────────────────────────────────────────────────────────
const Spinner = () => (
  <div style={{ display:"flex", alignItems:"center", justifyContent:"center", height:200 }}>
    <div style={{
      width:40, height:40, borderRadius:"50%",
      border:`3px solid ${T.border}`, borderTopColor:T.accent,
      animation:"spin 0.8s linear infinite",
    }}/>
  </div>
);

const KPICard = ({ label, value, sub, color = T.accent, icon }) => (
  <div style={{
    background: T.card, border:`1px solid ${T.border}`, borderRadius:16,
    padding:"20px 24px", flex:1, minWidth:150,
    borderTop:`3px solid ${color}`, position:"relative", overflow:"hidden",
  }}>
    <div style={{ fontSize:28, marginBottom:4 }}>{icon}</div>
    <div style={{ fontSize:26, fontWeight:700, color, fontFamily:"'Space Mono', monospace" }}>{value}</div>
    <div style={{ fontSize:12, color:T.muted, marginTop:2, textTransform:"uppercase", letterSpacing:1 }}>{label}</div>
    {sub && <div style={{ fontSize:11, color:T.text, opacity:0.6, marginTop:4 }}>{sub}</div>}
  </div>
);

const SectionTitle = ({ children, accent = T.accent }) => (
  <div style={{ display:"flex", alignItems:"center", gap:10, margin:"32px 0 16px" }}>
    <div style={{ width:4, height:24, background:accent, borderRadius:2 }}/>
    <h2 style={{ margin:0, fontSize:17, fontWeight:700, color:T.text, letterSpacing:0.3 }}>{children}</h2>
  </div>
);

const Badge = ({ text, color }) => (
  <span style={{
    background:`${color}22`, color, border:`1px solid ${color}55`,
    borderRadius:6, padding:"2px 10px", fontSize:11, fontWeight:700,
    letterSpacing:0.5, textTransform:"uppercase",
  }}>{text}</span>
);

const Tab = ({ active, onClick, children }) => (
  <button onClick={onClick} style={{
    background: active ? T.accent : "transparent",
    color: active ? T.navy : T.muted,
    border: "none", borderRadius:8, padding:"8px 18px",
    fontSize:13, fontWeight:700, cursor:"pointer",
    transition:"all 0.2s", letterSpacing:0.3,
  }}>{children}</button>
);

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background:T.ink, border:`1px solid ${T.border}`, borderRadius:10,
      padding:"10px 14px", fontSize:12,
    }}>
      {label && <div style={{ color:T.muted, marginBottom:4 }}>{label}</div>}
      {payload.map((p, i) => (
        <div key={i} style={{ color:p.color || T.accent }}>
          {p.name}: <strong>{typeof p.value === "number" ? p.value.toLocaleString() : p.value}</strong>
        </div>
      ))}
    </div>
  );
};

// ─── CONFUSION MATRIX ─────────────────────────────────────────────────────────
const ConfusionMatrix = ({ tn, fp, fn, tp }) => {
  const total = tn + fp + fn + tp;
  const cells = [
    { label:"True Negative", val:tn, color:T.green, desc:"Correctly predicted: won't buy" },
    { label:"False Positive", val:fp, color:T.amber, desc:"Predicted buy, but didn't" },
    { label:"False Negative", val:fn, color:T.red,   desc:"Predicted no, but did buy" },
    { label:"True Positive",  val:tp, color:T.accent, desc:"Correctly predicted: will buy" },
  ];
  return (
    <div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, maxWidth:340 }}>
        {cells.map((c) => (
          <div key={c.label} style={{
            background:`${c.color}15`, border:`1px solid ${c.color}44`,
            borderRadius:10, padding:"14px 16px", textAlign:"center",
          }}>
            <div style={{ fontSize:28, fontWeight:800, color:c.color, fontFamily:"'Space Mono', monospace" }}>
              {c.val}
            </div>
            <div style={{ fontSize:10, color:c.color, fontWeight:700, marginTop:2 }}>{c.label}</div>
            <div style={{ fontSize:10, color:T.muted, marginTop:4, lineHeight:1.3 }}>{c.desc}</div>
          </div>
        ))}
      </div>
      <div style={{ marginTop:10, fontSize:11, color:T.muted }}>
        Total test samples: <strong style={{ color:T.text }}>{total}</strong>
      </div>
    </div>
  );
};

// ─── PREDICTOR FORM ───────────────────────────────────────────────────────────
const PredictorForm = () => {
  const [form, setForm] = useState({
    age:35, total_orders:8, avg_order_value:120,
    days_since_last_purchase:45, membership_years:2, support_tickets:1,
  });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const fields = [
    { key:"age",                     label:"Age",                    min:18, max:80,  step:1,   icon:"👤" },
    { key:"total_orders",            label:"Total Orders",           min:1,  max:50,  step:1,   icon:"📦" },
    { key:"avg_order_value",         label:"Avg Order Value ($)",    min:10, max:1000,step:10,  icon:"💰" },
    { key:"days_since_last_purchase",label:"Days Since Last Order",  min:1,  max:365, step:1,   icon:"📅" },
    { key:"membership_years",        label:"Membership Years",       min:0,  max:15,  step:0.5, icon:"🏅" },
    { key:"support_tickets",         label:"Support Tickets",        min:0,  max:15,  step:1,   icon:"🎧" },
  ];

  const handlePredict = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/predict`, {
        method:"POST",
        headers:{ "Content-Type":"application/json" },
        body: JSON.stringify(form),
      });
      const d = await res.json();
      setResult(d);
    } catch (e) {
      setResult({ error: e.message });
    }
    setLoading(false);
  };

  const willBuy = result && !result.error && result.will_purchase_again === 1;

  return (
    <div style={{ display:"flex", gap:24, flexWrap:"wrap" }}>
      {/* Controls */}
      <div style={{
        flex:1, minWidth:280,
        background:T.card, border:`1px solid ${T.border}`, borderRadius:16, padding:24,
      }}>
        <div style={{ marginBottom:20, fontSize:13, color:T.muted }}>
          Adjust sliders to simulate a customer profile
        </div>
        {fields.map(({ key, label, min, max, step, icon }) => (
          <div key={key} style={{ marginBottom:18 }}>
            <div style={{ display:"flex", justifyContent:"space-between", marginBottom:6 }}>
              <span style={{ fontSize:12, color:T.text }}>{icon} {label}</span>
              <span style={{ fontSize:13, fontWeight:700, color:T.accent, fontFamily:"'Space Mono', monospace" }}>
                {key === "avg_order_value" ? `$${form[key]}` : form[key]}
              </span>
            </div>
            <input
              type="range" min={min} max={max} step={step}
              value={form[key]}
              onChange={(e) => setForm((f) => ({ ...f, [key]: parseFloat(e.target.value) }))}
              style={{ width:"100%", accentColor:T.accent, cursor:"pointer" }}
            />
          </div>
        ))}
        <button onClick={handlePredict} disabled={loading} style={{
          width:"100%", padding:"12px 0", borderRadius:10, border:"none",
          background: loading ? T.border : `linear-gradient(135deg, ${T.accent}, ${T.green})`,
          color:T.navy, fontWeight:800, fontSize:14, cursor: loading ? "wait" : "pointer",
          letterSpacing:0.5, transition:"opacity 0.2s",
        }}>
          {loading ? "Predicting…" : "⚡ Predict Now"}
        </button>
      </div>

      {/* Result */}
      <div style={{
        flex:1, minWidth:240,
        background:T.card, border:`1px solid ${T.border}`, borderRadius:16, padding:24,
        display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center",
        minHeight:300,
      }}>
        {!result ? (
          <div style={{ textAlign:"center", color:T.muted }}>
            <div style={{ fontSize:48, marginBottom:12 }}>🔮</div>
            <div>Run the predictor to see results</div>
          </div>
        ) : result.error ? (
          <div style={{ color:T.red }}>{result.error}</div>
        ) : (
          <>
            <div style={{ fontSize:60, marginBottom:8 }}>{willBuy ? "✅" : "❌"}</div>
            <div style={{
              fontSize:22, fontWeight:800, color: willBuy ? T.green : T.red,
              marginBottom:4,
            }}>
              {willBuy ? "Will Purchase Again" : "Unlikely to Return"}
            </div>
            <div style={{
              fontSize:36, fontWeight:900, fontFamily:"'Space Mono', monospace",
              color: willBuy ? T.green : T.red, margin:"12px 0",
            }}>
              {result.probability}%
            </div>
            <div style={{ color:T.muted, fontSize:12, marginBottom:16 }}>Purchase Probability</div>
            <div style={{ display:"flex", gap:8, flexWrap:"wrap", justifyContent:"center" }}>
              <Badge text={result.segment + " Value"} color={SEG_COLOR[result.segment] || T.accent} />
            </div>
            <div style={{
              marginTop:16, display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:8, width:"100%",
            }}>
              {[
                { label:"Total Spent", val:`$${result.total_spent?.toFixed(0)}` },
                { label:"Recency",     val:(result.recency_score * 100)?.toFixed(0) + "%" },
                { label:"Loyalty",     val:result.loyalty_score?.toFixed(1) },
              ].map((m) => (
                <div key={m.label} style={{
                  background:T.ink, borderRadius:8, padding:"10px 8px", textAlign:"center",
                }}>
                  <div style={{ fontSize:15, fontWeight:700, color:T.accent }}>{m.val}</div>
                  <div style={{ fontSize:10, color:T.muted, marginTop:2 }}>{m.label}</div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

// ─── DATASET TAB ──────────────────────────────────────────────────────────────
const DatasetTab = () => {
  const { data, loading } = useFetch(`${API}/dataset`);
  const [showAll, setShowAll] = useState(false);

  if (loading) return <Spinner />;
  if (!data) return null;

  const { preview, column_descriptions, cleaning_summary: cs } = data;
  const rows = showAll ? preview : preview.slice(0, 10);

  const cols = ["customer_id","age","total_orders","avg_order_value",
                "days_since_last_purchase","membership_years","support_tickets",
                "total_spent","recency_score","loyalty_score","customer_segment",
                "will_purchase_again"];

  return (
    <div>
      {/* Cleaning summary */}
      <SectionTitle accent={T.green}>🧹 Data Cleaning Summary</SectionTitle>
      <div style={{ display:"flex", gap:12, flexWrap:"wrap", marginBottom:24 }}>
        {[
          { label:"Missing Values Fixed", val:cs.missing_before, color:T.red },
          { label:"After Cleaning",       val:cs.missing_after,  color:T.green },
          { label:"Outliers Capped",      val:cs.outliers_fixed, color:T.amber },
          { label:"Total Rows",           val:cs.rows,           color:T.accent },
        ].map((k) => (
          <KPICard key={k.label} label={k.label} value={k.val} color={k.color} icon="" />
        ))}
      </div>

      <div style={{
        background:T.card, border:`1px solid ${T.border}`, borderRadius:12, padding:16,
        marginBottom:24,
      }}>
        <div style={{ fontSize:13, color:T.accent, fontWeight:700, marginBottom:8 }}>
          ✨ New Engineered Features
        </div>
        <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
          {cs.new_features.map((f) => (
            <Badge key={f} text={f} color={T.green} />
          ))}
        </div>
      </div>

      {/* Column descriptions */}
      <SectionTitle accent={T.purple}>📋 Column Dictionary</SectionTitle>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill, minmax(260px,1fr))", gap:10, marginBottom:24 }}>
        {Object.entries(column_descriptions).map(([col, desc]) => (
          <div key={col} style={{
            background:T.ink, border:`1px solid ${T.border}`, borderRadius:10, padding:"12px 14px",
          }}>
            <div style={{ fontSize:12, fontWeight:700, color:T.accent, fontFamily:"'Space Mono', monospace", marginBottom:4 }}>
              {col}
            </div>
            <div style={{ fontSize:11, color:T.muted, lineHeight:1.5 }}>{desc}</div>
          </div>
        ))}
      </div>

      {/* Data table */}
      <SectionTitle accent={T.accent}>📊 Dataset Preview</SectionTitle>
      <div style={{ overflowX:"auto", borderRadius:12, border:`1px solid ${T.border}` }}>
        <table style={{ borderCollapse:"collapse", width:"100%", fontSize:11 }}>
          <thead>
            <tr style={{ background:T.ink }}>
              {cols.map((c) => (
                <th key={c} style={{
                  padding:"10px 12px", textAlign:"left", color:T.muted,
                  borderBottom:`1px solid ${T.border}`, whiteSpace:"nowrap",
                  fontFamily:"'Space Mono', monospace", fontSize:10,
                }}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} style={{ background: i % 2 === 0 ? "transparent" : "#0D1C35" }}>
                {cols.map((c) => {
                  const v = row[c];
                  let color = T.text;
                  if (c === "will_purchase_again") color = v === 1 ? T.green : T.red;
                  if (c === "customer_segment") color = SEG_COLOR[v] || T.text;
                  return (
                    <td key={c} style={{
                      padding:"8px 12px", color, borderBottom:`1px solid ${T.border}22`,
                      fontFamily: c === "customer_id" || c === "customer_segment" ? "inherit" : "'Space Mono', monospace",
                      fontSize:11, whiteSpace:"nowrap",
                    }}>
                      {c === "will_purchase_again" ? (v === 1 ? "✅ Yes" : "❌ No")
                        : c === "customer_segment" ? <Badge text={v} color={SEG_COLOR[v] || T.muted} />
                        : typeof v === "number" ? (Number.isInteger(v) ? v : v?.toFixed(2))
                        : v ?? "—"}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button onClick={() => setShowAll(!showAll)} style={{
        marginTop:12, padding:"8px 18px", background:"transparent", border:`1px solid ${T.border}`,
        borderRadius:8, color:T.muted, cursor:"pointer", fontSize:12,
      }}>
        {showAll ? "Show less ▲" : `Show all ${preview.length} rows ▼`}
      </button>
    </div>
  );
};

// ─── ANALYSIS TAB ─────────────────────────────────────────────────────────────
const AnalysisTab = () => {
  const { data, loading } = useFetch(`${API}/stats`);
  if (loading) return <Spinner />;
  if (!data) return null;

  const {
    total_customers, purchase_rate, train_size, test_size,
    segment_counts, segment_stats, age_purchase_rate,
    order_distribution, recency_scatter, top_customers,
  } = data;

  // Prepare chart data
  const segPie = Object.entries(segment_counts).map(([name, value]) => ({
    name, value, color: SEG_COLOR[name] || T.accent,
  }));

  const agePurchase = Object.entries(age_purchase_rate).map(([age, rate]) => ({
    age, rate: Math.round(rate * 100),
  }));

  const orderDist = Object.entries(order_distribution).map(([range, count]) => ({
    range, count,
  })).sort((a, b) => {
    const order = ["1-5","6-10","11-15","16-20","21-30"];
    return order.indexOf(a.range) - order.indexOf(b.range);
  });

  const radarData = segment_stats.map((s) => ({
    segment: s.customer_segment,
    "Avg Spent": Math.round(s.avg_total_spent),
    "Avg Orders": Math.round(s.avg_orders * 10),
    "Purchase Rate": Math.round(s.purchase_rate * 100),
    count: s.count,
    purchase_pct: Math.round(s.purchase_rate * 100),
  }));

  return (
    <div>
      {/* KPIs */}
      <SectionTitle accent={T.accent}>📈 Key Metrics</SectionTitle>
      <div style={{ display:"flex", gap:12, flexWrap:"wrap", marginBottom:24 }}>
        <KPICard label="Total Customers" value={total_customers} color={T.accent} icon="👥" />
        <KPICard label="Repurchase Rate" value={`${purchase_rate}%`} color={T.green} icon="🔄"
          sub="Customers likely to buy again" />
        <KPICard label="Training Set" value={train_size} color={T.purple} icon="🎓" sub="75% of data" />
        <KPICard label="Test Set" value={test_size} color={T.amber} icon="🧪" sub="25% of data" />
      </div>

      {/* Charts row 1 */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16, marginBottom:24 }}>
        {/* Segment Pie */}
        <div style={{
          background:T.card, border:`1px solid ${T.border}`, borderRadius:16, padding:20,
        }}>
          <div style={{ fontSize:13, fontWeight:700, color:T.text, marginBottom:16 }}>
            Customer Segments Distribution
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={segPie} cx="50%" cy="50%" innerRadius={55} outerRadius={85}
                   dataKey="value" paddingAngle={3}>
                {segPie.map((entry, i) => (
                  <Cell key={i} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
              <Legend formatter={(v) => <span style={{ color:T.text, fontSize:12 }}>{v}</span>} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Age vs Purchase Rate */}
        <div style={{
          background:T.card, border:`1px solid ${T.border}`, borderRadius:16, padding:20,
        }}>
          <div style={{ fontSize:13, fontWeight:700, color:T.text, marginBottom:16 }}>
            Purchase Rate by Age Group (%)
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={agePurchase} barSize={28}>
              <CartesianGrid strokeDasharray="3 3" stroke={T.border} />
              <XAxis dataKey="age" tick={{ fill:T.muted, fontSize:11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill:T.muted, fontSize:11 }} axisLine={false} tickLine={false} domain={[0,100]} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="rate" name="Purchase Rate %" fill={T.accent} radius={[4,4,0,0]}>
                {agePurchase.map((_, i) => (
                  <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Charts row 2 */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16, marginBottom:24 }}>
        {/* Orders Distribution */}
        <div style={{
          background:T.card, border:`1px solid ${T.border}`, borderRadius:16, padding:20,
        }}>
          <div style={{ fontSize:13, fontWeight:700, color:T.text, marginBottom:16 }}>
            Order Frequency Distribution
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={orderDist} barSize={28}>
              <CartesianGrid strokeDasharray="3 3" stroke={T.border} />
              <XAxis dataKey="range" tick={{ fill:T.muted, fontSize:11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill:T.muted, fontSize:11 }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="count" name="Customers" fill={T.green} radius={[4,4,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Recency Scatter */}
        <div style={{
          background:T.card, border:`1px solid ${T.border}`, borderRadius:16, padding:20,
        }}>
          <div style={{ fontSize:13, fontWeight:700, color:T.text, marginBottom:4 }}>
            Recency vs Purchase Outcome
          </div>
          <div style={{ fontSize:11, color:T.muted, marginBottom:12 }}>
            🔵 Will Buy &nbsp;|&nbsp; 🔴 Won't Buy
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <ScatterChart>
              <CartesianGrid strokeDasharray="3 3" stroke={T.border} />
              <XAxis dataKey="days_since_last_purchase" name="Days" type="number"
                     tick={{ fill:T.muted, fontSize:10 }} axisLine={false} tickLine={false}
                     label={{ value:"Days Since Purchase", fill:T.muted, fontSize:10, position:"insideBottom", offset:-2 }} />
              <YAxis dataKey="will_purchase_again" name="Will Buy" type="number"
                     tick={{ fill:T.muted, fontSize:10 }} axisLine={false} tickLine={false}
                     domain={[-0.2,1.2]} ticks={[0,1]} />
              <Tooltip content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload;
                return (
                  <div style={{ background:T.ink, border:`1px solid ${T.border}`, borderRadius:8, padding:"8px 12px", fontSize:11 }}>
                    <div>Days: {d.days_since_last_purchase}</div>
                    <div style={{ color: d.will_purchase_again ? T.green : T.red }}>
                      {d.will_purchase_again ? "Will Buy ✅" : "Won't Buy ❌"}
                    </div>
                  </div>
                );
              }} />
              <Scatter
                data={recency_scatter.map((d) => ({ ...d, fill: d.will_purchase_again ? T.accent : T.red }))}
                fill={T.accent}
                shape={(props) => {
                  const { cx, cy, fill, payload } = props;
                  return <circle cx={cx} cy={cy} r={4} fill={payload.will_purchase_again ? T.accent : T.red} opacity={0.7} />;
                }}
              />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Segment comparison table */}
      <SectionTitle accent={T.amber}>🏷️ Segment Performance</SectionTitle>
      <div style={{ overflowX:"auto", borderRadius:12, border:`1px solid ${T.border}`, marginBottom:24 }}>
        <table style={{ borderCollapse:"collapse", width:"100%", fontSize:12 }}>
          <thead>
            <tr style={{ background:T.ink }}>
              {["Segment","Count","Avg Spent","Avg Orders","Avg Days Since Order","Purchase Rate"].map((h) => (
                <th key={h} style={{ padding:"12px 16px", textAlign:"left", color:T.muted,
                  borderBottom:`1px solid ${T.border}`, fontSize:11, fontWeight:700 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {segment_stats.map((s, i) => (
              <tr key={i} style={{ background: i % 2 === 0 ? "transparent" : "#0D1C35" }}>
                <td style={{ padding:"12px 16px", borderBottom:`1px solid ${T.border}22` }}>
                  <Badge text={s.customer_segment} color={SEG_COLOR[s.customer_segment] || T.accent} />
                </td>
                <td style={{ padding:"12px 16px", color:T.text, borderBottom:`1px solid ${T.border}22`, fontFamily:"'Space Mono', monospace" }}>{s.count}</td>
                <td style={{ padding:"12px 16px", color:T.amber, borderBottom:`1px solid ${T.border}22`, fontFamily:"'Space Mono', monospace" }}>${s.avg_total_spent.toFixed(0)}</td>
                <td style={{ padding:"12px 16px", color:T.text, borderBottom:`1px solid ${T.border}22`, fontFamily:"'Space Mono', monospace" }}>{s.avg_orders.toFixed(1)}</td>
                <td style={{ padding:"12px 16px", color:T.text, borderBottom:`1px solid ${T.border}22`, fontFamily:"'Space Mono', monospace" }}>{s.avg_recency.toFixed(0)}</td>
                <td style={{ padding:"12px 16px", borderBottom:`1px solid ${T.border}22` }}>
                  <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                    <div style={{
                      height:6, width:`${s.purchase_rate * 100}%`, maxWidth:80,
                      background: s.purchase_rate > 0.7 ? T.green : s.purchase_rate > 0.5 ? T.amber : T.red,
                      borderRadius:3,
                    }}/>
                    <span style={{ color:T.text, fontFamily:"'Space Mono', monospace", fontSize:11 }}>
                      {(s.purchase_rate * 100).toFixed(0)}%
                    </span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Top customers */}
      <SectionTitle accent={T.green}>🏆 Top 10 Customers by Spend</SectionTitle>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(200px,1fr))", gap:10 }}>
        {top_customers.map((c, i) => (
          <div key={i} style={{
            background:T.card, border:`1px solid ${SEG_COLOR[c.customer_segment] || T.border}55`,
            borderRadius:12, padding:"14px 16px",
          }}>
            <div style={{ display:"flex", justifyContent:"space-between", marginBottom:6 }}>
              <span style={{ fontSize:12, fontWeight:700, color:T.text, fontFamily:"'Space Mono', monospace" }}>
                {c.customer_id}
              </span>
              <Badge text={c.customer_segment} color={SEG_COLOR[c.customer_segment] || T.accent} />
            </div>
            <div style={{ fontSize:20, fontWeight:800, color:T.amber, fontFamily:"'Space Mono', monospace" }}>
              ${c.total_spent.toLocaleString()}
            </div>
            <div style={{ fontSize:11, color:T.muted, marginTop:4 }}>
              {c.total_orders} orders &nbsp;|&nbsp;
              <span style={{ color: c.will_purchase_again ? T.green : T.red }}>
                {c.will_purchase_again ? "Returning ✅" : "At Risk ❌"}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ─── MODELS TAB ───────────────────────────────────────────────────────────────
const ModelsTab = () => {
  const { data, loading } = useFetch(`${API}/models`);
  if (loading) return <Spinner />;
  if (!data) return null;

  const { logistic_regression: lr, decision_tree_basic: dtb, decision_tree_improved: dti } = data;

  const compData = [
    { name:"Logistic Regression",    accuracy: lr?.accuracy },
    { name:"Decision Tree (Basic)",  accuracy: dtb?.accuracy },
    { name:"Decision Tree (Tuned)",  accuracy: dti?.accuracy },
  ];

  const featImp = dti?.feature_importance
    ? Object.entries(dti.feature_importance).map(([f, v]) => ({
        feature: f.replace(/_/g," "), value: Math.round(v * 100),
      }))
    : [];

  return (
    <div>
      {/* Accuracy comparison */}
      <SectionTitle accent={T.accent}>⚡ Model Accuracy Comparison</SectionTitle>
      <div style={{
        background:T.card, border:`1px solid ${T.border}`, borderRadius:16, padding:20, marginBottom:24,
      }}>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={compData} barSize={36} layout="vertical">
            <CartesianGrid strokeDasharray="3 3" stroke={T.border} horizontal={false} />
            <XAxis type="number" domain={[0,100]} tick={{ fill:T.muted, fontSize:11 }}
                   axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
            <YAxis type="category" dataKey="name" tick={{ fill:T.text, fontSize:11 }}
                   axisLine={false} tickLine={false} width={170} />
            <Tooltip formatter={(v) => [`${v}%`, "Accuracy"]} contentStyle={{ background:T.ink, border:`1px solid ${T.border}`, borderRadius:8 }} />
            <Bar dataKey="accuracy" name="Accuracy" radius={[0,6,6,0]}>
              {compData.map((_, i) => (
                <Cell key={i} fill={PALETTE[i]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Model cards */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(280px,1fr))", gap:16, marginBottom:24 }}>
        {[
          { title:"Logistic Regression", data:lr, color:T.accent,
            note:"Linear model — simple, fast, works well for binary outcomes. Uses scaled features." },
          { title:"Decision Tree (Basic)", data:dtb, color:T.amber,
            note:"Unconstrained tree — can overfit. No depth limit = memorizes training data." },
          { title:"Decision Tree (Tuned)", data:dti, color:T.green,
            note:dti?.improvement_note || "Improved via max_depth=5 & min_samples_split=10." },
        ].map(({ title, data:m, color, note }) => (
          <div key={title} style={{
            background:T.card, border:`1px solid ${T.border}`,
            borderRadius:16, padding:20, borderTop:`3px solid ${color}`,
          }}>
            <div style={{ fontSize:13, fontWeight:700, color:T.text, marginBottom:6 }}>{title}</div>
            <div style={{ fontSize:32, fontWeight:900, color, fontFamily:"'Space Mono', monospace" }}>
              {m?.accuracy}%
            </div>
            <div style={{ fontSize:11, color:T.muted, marginBottom:14, lineHeight:1.5 }}>{note}</div>
            {m && <ConfusionMatrix tn={m.tn} fp={m.fp} fn={m.fn} tp={m.tp} />}
          </div>
        ))}
      </div>

      {/* Feature importance */}
      {featImp.length > 0 && (
        <>
          <SectionTitle accent={T.purple}>🔑 Feature Importance (Tuned Decision Tree)</SectionTitle>
          <div style={{
            background:T.card, border:`1px solid ${T.border}`, borderRadius:16, padding:20,
          }}>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={featImp} barSize={20} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke={T.border} horizontal={false} />
                <XAxis type="number" tick={{ fill:T.muted, fontSize:11 }} axisLine={false} tickLine={false}
                       tickFormatter={(v) => `${v}%`} />
                <YAxis type="category" dataKey="feature" tick={{ fill:T.text, fontSize:11 }}
                       axisLine={false} tickLine={false} width={160} />
                <Tooltip formatter={(v) => [`${v}%`, "Importance"]} contentStyle={{ background:T.ink, border:`1px solid ${T.border}`, borderRadius:8 }} />
                <Bar dataKey="value" name="Importance %" radius={[0,6,6,0]}>
                  {featImp.map((_, i) => (
                    <Cell key={i} fill={i === 0 ? T.green : i === 1 ? T.accent : i < 4 ? T.purple : T.muted} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      )}

      {/* Live predictor */}
      <SectionTitle accent={T.green}>🎮 Live Customer Predictor</SectionTitle>
      <PredictorForm />
    </div>
  );
};

// ─── INSIGHTS TAB ─────────────────────────────────────────────────────────────
const InsightsTab = () => {
  const { data, loading } = useFetch(`${API}/insights`);
  if (loading) return <Spinner />;
  if (!data) return null;

  const { insights, summary: s } = data;

  const ICON_MAP = {
    crown: "👑", "trending-up": "📈", mail: "✉️", clock: "⏰", headphones: "🎧",
  };

  return (
    <div>
      {/* Business Summary */}
      <SectionTitle accent={T.accent}>📋 Executive Summary</SectionTitle>
      <div style={{
        background:`linear-gradient(135deg, ${T.card}, #0D1F3C)`,
        border:`1px solid ${T.border}`, borderRadius:16, padding:24, marginBottom:24,
      }}>
        <div style={{ fontSize:15, lineHeight:1.8, color:T.text }}>
          Our analysis of <strong style={{ color:T.accent }}>{s.total_customers} customers</strong> reveals
          that <strong style={{ color:T.green }}>{s.repurchase_rate}%</strong> are predicted to purchase again.
          Customers are segmented into three tiers — High (<strong style={{ color:T.high }}>{s.high_count}</strong>),
          Medium (<strong style={{ color:T.med }}>{s.medium_count}</strong>), and
          Low (<strong style={{ color:T.low }}>{s.low_count}</strong>) — each requiring a distinct strategy.
          The average order value across all customers is <strong style={{ color:T.amber }}>${s.avg_order_value}</strong>,
          with average lifetime spend of <strong style={{ color:T.amber }}>${s.avg_total_spent.toFixed(0)}</strong>.
          Key drivers of repeat purchase include recency of last order, total orders placed, and membership duration.
        </div>
      </div>

      {/* KPIs */}
      <div style={{ display:"flex", gap:12, flexWrap:"wrap", marginBottom:28 }}>
        <KPICard label="Repurchase Rate" value={`${s.repurchase_rate}%`} color={T.green} icon="🔄" />
        <KPICard label="Avg Order Value" value={`$${s.avg_order_value}`} color={T.amber} icon="💰" />
        <KPICard label="Avg Lifetime Spend" value={`$${s.avg_total_spent.toFixed(0)}`} color={T.accent} icon="💎" />
        <KPICard label="High-Value Customers" value={s.high_count} color={T.high} icon="👑" />
      </div>

      {/* Insight cards */}
      <SectionTitle accent={T.purple}>💡 Strategic Recommendations</SectionTitle>
      <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
        {insights.map((ins, i) => (
          <div key={i} style={{
            background:T.card, border:`1px solid ${T.border}`, borderRadius:14, padding:20,
            display:"flex", gap:16, alignItems:"flex-start",
          }}>
            <div style={{
              fontSize:28, width:44, height:44, display:"flex", alignItems:"center", justifyContent:"center",
              background:`${SEG_COLOR[ins.segment] || T.accent}20`, borderRadius:10, flexShrink:0,
            }}>
              {ICON_MAP[ins.icon] || "💡"}
            </div>
            <div style={{ flex:1 }}>
              <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:6 }}>
                <span style={{ fontSize:14, fontWeight:700, color:T.text }}>{ins.title}</span>
                {ins.segment !== "All" && (
                  <Badge text={ins.segment + " Segment"} color={SEG_COLOR[ins.segment] || T.accent} />
                )}
              </div>
              <p style={{ margin:0, fontSize:13, color:T.muted, lineHeight:1.6 }}>{ins.detail}</p>
            </div>
            <div style={{
              background:`${T.accent}15`, border:`1px solid ${T.accent}44`,
              borderRadius:8, padding:"8px 14px", fontSize:11, fontWeight:700,
              color:T.accent, whiteSpace:"nowrap", flexShrink:0, alignSelf:"center",
            }}>
              {ins.action}
            </div>
          </div>
        ))}
      </div>

      {/* Summary table */}
      <SectionTitle accent={T.amber}>📊 Segment Action Plan</SectionTitle>
      <div style={{ overflowX:"auto", borderRadius:12, border:`1px solid ${T.border}` }}>
        <table style={{ borderCollapse:"collapse", width:"100%", fontSize:12 }}>
          <thead>
            <tr style={{ background:T.ink }}>
              {["Segment","Priority","Strategy","Expected Impact"].map((h) => (
                <th key={h} style={{ padding:"12px 16px", textAlign:"left", color:T.muted,
                  borderBottom:`1px solid ${T.border}`, fontSize:11 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[
              { seg:"High",   pri:"RETAIN",   color:T.high, strategy:"VIP loyalty program, exclusive early access, personalized outreach", impact:"Maintain 85%+ retention rate" },
              { seg:"Medium", pri:"GROW",      color:T.med,  strategy:"Upgrade discounts, cross-sell bundles, milestone rewards",           impact:"Convert 30% to High tier" },
              { seg:"Low",    pri:"RE-ENGAGE", color:T.low,  strategy:"Win-back emails, time-limited offers, simple re-entry promotions",   impact:"Recover 20% of at-risk customers" },
            ].map((r, i) => (
              <tr key={i} style={{ background: i % 2 === 0 ? "transparent" : "#0D1C35" }}>
                <td style={{ padding:"12px 16px", borderBottom:`1px solid ${T.border}22` }}>
                  <Badge text={r.seg} color={r.color} />
                </td>
                <td style={{ padding:"12px 16px", borderBottom:`1px solid ${T.border}22` }}>
                  <Badge text={r.pri} color={r.color} />
                </td>
                <td style={{ padding:"12px 16px", color:T.muted, borderBottom:`1px solid ${T.border}22`, lineHeight:1.5 }}>{r.strategy}</td>
                <td style={{ padding:"12px 16px", color:T.green, borderBottom:`1px solid ${T.border}22`, fontWeight:700, fontSize:11 }}>{r.impact}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
const TABS = [
  { id:"dataset",  label:"📁 Dataset",   comp:DatasetTab  },
  { id:"analysis", label:"📊 Analysis",  comp:AnalysisTab },
  { id:"models",   label:"🤖 ML Models", comp:ModelsTab   },
  { id:"insights", label:"💼 Insights",  comp:InsightsTab },
];

export default function App() {
  const [activeTab, setActiveTab] = useState("dataset");
  const ActiveComp = TABS.find((t) => t.id === activeTab)?.comp || DatasetTab;

  return (
    <div style={{
      minHeight:"100vh",
      background:T.navy,
      fontFamily:"'DM Sans', 'Segoe UI', sans-serif",
      color:T.text,
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Space+Mono:wght@400;700&display=swap');
        @keyframes spin { to { transform: rotate(360deg); } }
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width:6px; height:6px; }
        ::-webkit-scrollbar-track { background: ${T.navy}; }
        ::-webkit-scrollbar-thumb { background: ${T.border}; border-radius:3px; }
        input[type=range] { height:4px; }
      `}</style>

      {/* Header */}
      <div style={{
        background:`linear-gradient(90deg, #020C1E 0%, ${T.ink} 100%)`,
        borderBottom:`1px solid ${T.border}`,
        padding:"18px 32px",
        display:"flex", alignItems:"center", justifyContent:"space-between",
      }}>
        <div>
          <div style={{ display:"flex", alignItems:"center", gap:10 }}>
            <div style={{
              width:32, height:32, borderRadius:8,
              background:`linear-gradient(135deg, ${T.accent}, ${T.green})`,
              display:"flex", alignItems:"center", justifyContent:"center",
              fontSize:16,
            }}>🛒</div>
            <div>
              <div style={{ fontSize:18, fontWeight:800, letterSpacing:0.3 }}>
                Customer Purchase Predictor
              </div>
              <div style={{ fontSize:11, color:T.muted, marginTop:1 }}>
                ML-Powered • Python Backend • React Dashboard
              </div>
            </div>
          </div>
        </div>
        <div style={{ display:"flex", gap:8 }}>
          <div style={{
            background:`${T.green}20`, border:`1px solid ${T.green}44`,
            borderRadius:20, padding:"4px 12px", fontSize:11, color:T.green, fontWeight:700,
          }}>
            ● API Connected
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{
        padding:"12px 32px",
        background:T.ink, borderBottom:`1px solid ${T.border}`,
        display:"flex", gap:6,
      }}>
        {TABS.map((t) => (
          <Tab key={t.id} active={activeTab === t.id} onClick={() => setActiveTab(t.id)}>
            {t.label}
          </Tab>
        ))}
      </div>

      {/* Content */}
      <div style={{ padding:"24px 32px", maxWidth:1200, margin:"0 auto" }}>
        <ActiveComp />
      </div>

      {/* Footer */}
      <div style={{
        borderTop:`1px solid ${T.border}`, padding:"16px 32px",
        display:"flex", justifyContent:"space-between", alignItems:"center",
        background:T.ink,
      }}>
        <div style={{ fontSize:11, color:T.muted }}>
          Built with Flask · Scikit-learn · Pandas · React · Recharts
        </div>
        <div style={{ fontSize:11, color:T.muted }}>
          300 synthetic customers · Logistic Regression + Decision Tree
        </div>
      </div>
    </div>
  );
}