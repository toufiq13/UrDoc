import { useState } from 'react'
import { RadialBarChart, RadialBar, PolarAngleAxis, ResponsiveContainer,
         BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts'

// ── Severity config ────────────────────────────────────────────────────────
const SEV_CONFIG = {
  Normal:   { color:'#00E87A', bg:'rgba(0,232,122,0.10)', label:'Normal' },
  Mild:     { color:'#FFD166', bg:'rgba(255,209,102,0.10)', label:'Mild' },
  Moderate: { color:'#FF8C42', bg:'rgba(255,140,66,0.10)', label:'Moderate' },
  Severe:   { color:'#FF3366', bg:'rgba(255,51,102,0.10)', label:'Severe' },
}

const FLAG_COLORS = { High:'#FF3366', Low:'#FFD166', Normal:'#00E87A' }

// ── Confidence Gauge ───────────────────────────────────────────────────────
function ConfidenceGauge({ value }) {
  const pct = Math.round(value * 100)
  const color = pct >= 80 ? '#FF3366' : pct >= 60 ? '#FF8C42' : '#FFD166'
  const data = [{ name:'conf', value:pct, fill:color }]

  return (
    <div style={{ textAlign:'center' }}>
      <div style={{ position:'relative', width:160, height:100, margin:'0 auto' }}>
        <ResponsiveContainer width="100%" height="100%">
          <RadialBarChart innerRadius={50} outerRadius={75}
            startAngle={180} endAngle={0} data={data} cx="50%" cy="90%">
            <PolarAngleAxis type="number" domain={[0,100]} angleAxisId={0} tick={false}/>
            <RadialBar background={{ fill:'rgba(255,255,255,0.05)' }}
              dataKey="value" angleAxisId={0} cornerRadius={6}/>
          </RadialBarChart>
        </ResponsiveContainer>
        <div style={{
          position:'absolute', bottom:0, left:'50%', transform:'translateX(-50%)',
          textAlign:'center',
        }}>
          <div style={{ fontFamily:'Syne', fontWeight:800, fontSize:28, color:color,
            textShadow:`0 0 16px ${color}88` }}>
            {pct}%
          </div>
          <div style={{ fontSize:10, color:'#4A6080', fontWeight:600, letterSpacing:'0.06em',
            textTransform:'uppercase', marginTop:2 }}>Confidence</div>
        </div>
      </div>
    </div>
  )
}

// ── Lab Values Table ───────────────────────────────────────────────────────
function LabTable({ values }) {
  if (!values?.length) return null
  const categories = [...new Set(values.map(v => v.category))]

  return (
    <div>
      {categories.map(cat => (
        <div key={cat} style={{ marginBottom:24 }}>
          <p style={{ fontSize:12, color:'#8DA5C0', fontWeight:600,
            letterSpacing:'0.08em', textTransform:'uppercase', marginBottom:10 }}>{cat}</p>
          <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
            {values.filter(v => v.category === cat).map(v => {
              const pct = v.reference_high > 0
                ? Math.min((v.value / v.reference_high) * 100, 130)
                : 50
              const fc = FLAG_COLORS[v.flag] || '#8DA5C0'
              return (
                <div key={v.name} style={{
                  display:'grid', gridTemplateColumns:'160px 1fr auto',
                  alignItems:'center', gap:16,
                  padding:'10px 14px', borderRadius:10,
                  background:'rgba(255,255,255,0.03)',
                  border:`1px solid ${v.flag !== 'Normal' ? `${fc}33` : 'rgba(255,255,255,0.06)'}`,
                }}>
                  <div>
                    <div style={{ fontSize:13, color:'#EEF4FF', fontWeight:500 }}>{v.name}</div>
                    <div style={{ fontSize:11, color:'#4A6080', marginTop:2 }}>
                      {v.reference_low} – {v.reference_high} {v.unit}
                    </div>
                  </div>
                  <div style={{ flex:1 }}>
                    <div style={{
                      height:4, borderRadius:2, background:'rgba(255,255,255,0.08)',
                      position:'relative', overflow:'hidden',
                    }}>
                      <div style={{
                        position:'absolute', left:0, top:0, bottom:0,
                        width:`${Math.min(pct,100)}%`,
                        background:`linear-gradient(90deg, ${fc}88, ${fc})`,
                        borderRadius:2, transition:'width 1s ease',
                      }}/>
                      {/* Normal range markers */}
                      <div style={{
                        position:'absolute', left:`${(v.reference_low/v.reference_high)*100}%`,
                        top:'-2px', bottom:'-2px', width:1,
                        background:'rgba(255,255,255,0.2)',
                      }}/>
                    </div>
                  </div>
                  <div style={{ textAlign:'right' }}>
                    <div style={{ fontSize:14, fontWeight:700, color:fc,
                      textShadow:`0 0 8px ${fc}66` }}>
                      {v.value} <span style={{ fontSize:11, fontWeight:400 }}>{v.unit}</span>
                    </div>
                    <div style={{
                      fontSize:10, fontWeight:700, color:fc,
                      letterSpacing:'0.05em', textTransform:'uppercase',
                    }}>{v.flag}</div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

// ── Main Result Page ───────────────────────────────────────────────────────
export default function ResultPage({ result, onNew, onHome }) {
  const [tab, setTab] = useState('summary')
  if (!result) return null

  const sev = SEV_CONFIG[result.severity] || SEV_CONFIG.Normal
  const isAffected = result.verdict === 'AFFECTED'

  // Bar chart data for confidence
  const confData = [
    { name: 'Confidence', value: Math.round(result.confidence * 100) },
    { name: 'Margin', value: 100 - Math.round(result.confidence * 100) },
  ]

  const TABS = ['summary', 'findings', ...(result.heatmap_base64 ? ['heatmap'] : []),
                ...(result.lab_values?.length ? ['lab values'] : [])]

  return (
    <div style={{ minHeight:'100vh', background:'#050911' }}>
      {/* ── NAV ── */}
      <nav style={{
        display:'flex', alignItems:'center', justifyContent:'space-between',
        padding:'0 40px', height:'68px',
        background:'rgba(5,9,17,0.9)',
        backdropFilter:'blur(20px)',
        borderBottom:'1px solid rgba(0,212,255,0.1)',
        position:'sticky', top:0, zIndex:100,
      }}>
        <button onClick={onNew} style={{
          background:'none', border:'none', color:'#8DA5C0',
          fontFamily:'DM Sans', fontSize:14, cursor:'pointer', transition:'color 0.2s',
        }}
        onMouseEnter={e => e.currentTarget.style.color='#EEF4FF'}
        onMouseLeave={e => e.currentTarget.style.color='#8DA5C0'}
        >
          ← New Analysis
        </button>
        <span style={{ fontFamily:'Syne', fontWeight:800, fontSize:20, color:'#EEF4FF' }}>
          Ur<span style={{ color:'#00D4FF' }}>Doc</span>
        </span>
        <button onClick={onHome} style={{
          padding:'8px 18px', borderRadius:100,
          background:'transparent', border:'1px solid rgba(255,255,255,0.1)',
          color:'#8DA5C0', fontSize:13, cursor:'pointer', fontFamily:'DM Sans',
          transition:'all 0.2s',
        }}
        onMouseEnter={e => { e.currentTarget.style.borderColor='rgba(0,212,255,0.3)'; e.currentTarget.style.color='#EEF4FF' }}
        onMouseLeave={e => { e.currentTarget.style.borderColor='rgba(255,255,255,0.1)'; e.currentTarget.style.color='#8DA5C0' }}
        >
          Home
        </button>
      </nav>

      <div style={{ maxWidth:900, margin:'0 auto', padding:'48px 24px 80px' }}>

        {/* ── REQUEST ID ── */}
        <div style={{
          display:'flex', alignItems:'center', justifyContent:'space-between',
          flexWrap:'wrap', gap:12, marginBottom:32,
        }}>
          <div>
            <div style={{ display:'flex', alignItems:'center', gap:10 }}>
              <span style={{ fontSize:12, color:'#4A6080', fontWeight:600,
                letterSpacing:'0.08em', textTransform:'uppercase' }}>
                Report #{result.request_id}
              </span>
              <span style={{ fontSize:11, padding:'2px 8px', borderRadius:100,
                background:'rgba(0,212,255,0.08)', color:'#00D4FF',
                border:'1px solid rgba(0,212,255,0.2)' }}>
                {result.input_type}
              </span>
            </div>
            <h1 style={{ fontFamily:'Syne', fontWeight:800,
              fontSize:'clamp(24px,3.5vw,36px)', color:'#EEF4FF', marginTop:8 }}>
              Diagnostic Report
            </h1>
          </div>
          <button onClick={onNew} style={{
            padding:'10px 22px', borderRadius:100,
            background:'linear-gradient(135deg, #00D4FF, #0066FF)',
            border:'none', color:'#fff', fontFamily:'Syne',
            fontWeight:700, fontSize:13, cursor:'pointer',
            boxShadow:'0 0 20px rgba(0,212,255,0.25)',
          }}>
            + New Analysis
          </button>
        </div>

        {/* ── VERDICT CARD ── */}
        <div style={{
          borderRadius:20, padding:'28px 28px',
          background: isAffected ? 'rgba(255,51,102,0.06)' : 'rgba(0,232,122,0.06)',
          border: `1px solid ${isAffected ? 'rgba(255,51,102,0.25)' : 'rgba(0,232,122,0.25)'}`,
          backdropFilter:'blur(20px)',
          marginBottom:20,
          display:'flex', flexWrap:'wrap', gap:24, alignItems:'center',
          boxShadow: isAffected
            ? '0 0 40px rgba(255,51,102,0.08)'
            : '0 0 40px rgba(0,232,122,0.08)',
        }}>
          {/* Left */}
          <div style={{ flex:1, minWidth:200 }}>
            <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:10 }}>
              <div style={{
                width:48, height:48, borderRadius:14,
                background: isAffected ? 'rgba(255,51,102,0.15)' : 'rgba(0,232,122,0.12)',
                border: `1px solid ${isAffected ? 'rgba(255,51,102,0.3)' : 'rgba(0,232,122,0.3)'}`,
                display:'flex', alignItems:'center', justifyContent:'center',
                fontSize:22,
              }}>
                {isAffected ? '⚠️' : '✅'}
              </div>
              <div>
                <div style={{ fontSize:11, color:'#8DA5C0', fontWeight:600,
                  letterSpacing:'0.08em', textTransform:'uppercase' }}>Verdict</div>
                <div style={{
                  fontFamily:'Syne', fontWeight:800, fontSize:22,
                  color: isAffected ? '#FF3366' : '#00E87A',
                  textShadow: isAffected
                    ? '0 0 20px rgba(255,51,102,0.4)'
                    : '0 0 20px rgba(0,232,122,0.4)',
                }}>
                  {result.verdict}
                </div>
              </div>
            </div>
            {result.disease && (
              <div style={{
                display:'inline-flex', alignItems:'center', gap:6,
                padding:'5px 12px', borderRadius:100,
                background:'rgba(255,51,102,0.1)',
                border:'1px solid rgba(255,51,102,0.25)',
                color:'#FF6688', fontSize:13, fontWeight:600,
              }}>
                🔬 {result.disease}
              </div>
            )}
          </div>

          {/* Confidence gauge */}
          <ConfidenceGauge value={result.confidence} />

          {/* Severity + Specialist */}
          <div style={{ display:'flex', flexDirection:'column', gap:12, minWidth:160 }}>
            <div>
              <div style={{ fontSize:11, color:'#8DA5C0', fontWeight:600,
                letterSpacing:'0.08em', textTransform:'uppercase', marginBottom:6 }}>Severity</div>
              <div style={{
                display:'inline-flex', alignItems:'center', gap:6,
                padding:'6px 14px', borderRadius:100,
                background: sev.bg, border:`1px solid ${sev.color}44`,
                color: sev.color, fontWeight:700, fontSize:14,
              }}>
                {result.severity}
              </div>
            </div>
            <div>
              <div style={{ fontSize:11, color:'#8DA5C0', fontWeight:600,
                letterSpacing:'0.08em', textTransform:'uppercase', marginBottom:6 }}>Consult</div>
              <div style={{ fontSize:14, color:'#EEF4FF', fontWeight:600 }}>{result.specialist}</div>
            </div>
          </div>
        </div>

        {/* ── TABS ── */}
        <div style={{
          display:'flex', gap:4, padding:'4px',
          borderRadius:12, background:'rgba(255,255,255,0.04)',
          border:'1px solid rgba(255,255,255,0.06)',
          marginBottom:20, width:'fit-content',
        }}>
          {TABS.map(t => (
            <button key={t} onClick={() => setTab(t)} style={{
              padding:'8px 18px', borderRadius:9,
              background: tab === t ? 'rgba(0,212,255,0.15)' : 'transparent',
              border: tab === t ? '1px solid rgba(0,212,255,0.3)' : '1px solid transparent',
              color: tab === t ? '#00D4FF' : '#8DA5C0',
              fontFamily:'DM Sans', fontWeight:600, fontSize:13,
              cursor:'pointer', transition:'all 0.2s',
              textTransform:'capitalize', letterSpacing:'0.02em',
            }}>
              {t}
            </button>
          ))}
        </div>

        {/* ── SUMMARY TAB ── */}
        {tab === 'summary' && (
          <div style={{ display:'flex', flexDirection:'column', gap:20 }}>

            {/* Synopsis */}
            <div style={{
              borderRadius:16, padding:'24px',
              background:'rgba(10,20,40,0.8)',
              border:'1px solid rgba(0,212,255,0.12)',
              backdropFilter:'blur(16px)',
            }}>
              <p style={{ fontSize:12, color:'#8DA5C0', fontWeight:600,
                letterSpacing:'0.08em', textTransform:'uppercase', marginBottom:12 }}>
                📋 AI Synopsis
              </p>
              <p style={{ color:'#C8D8E8', fontSize:15, lineHeight:1.8 }}>
                {result.synopsis}
              </p>
            </div>

            {/* Next Steps */}
            <div style={{
              borderRadius:16, padding:'24px',
              background:'rgba(10,20,40,0.8)',
              border:'1px solid rgba(255,255,255,0.06)',
              backdropFilter:'blur(16px)',
            }}>
              <p style={{ fontSize:12, color:'#8DA5C0', fontWeight:600,
                letterSpacing:'0.08em', textTransform:'uppercase', marginBottom:16 }}>
                🎯 Recommended Next Steps
              </p>
              <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                {result.next_steps?.map((step, i) => (
                  <div key={i} style={{
                    display:'flex', alignItems:'flex-start', gap:12,
                    padding:'12px 14px', borderRadius:10,
                    background:'rgba(0,212,255,0.03)',
                    border:'1px solid rgba(0,212,255,0.08)',
                  }}>
                    <div style={{
                      minWidth:24, height:24, borderRadius:7,
                      background:'rgba(0,212,255,0.1)',
                      border:'1px solid rgba(0,212,255,0.2)',
                      display:'flex', alignItems:'center', justifyContent:'center',
                      fontSize:11, fontWeight:800, color:'#00D4FF',
                      fontFamily:'Syne',
                    }}>{i + 1}</div>
                    <p style={{ color:'#C8D8E8', fontSize:14, lineHeight:1.6 }}>{step}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── FINDINGS TAB ── */}
        {tab === 'findings' && (
          <div style={{
            borderRadius:16, padding:'24px',
            background:'rgba(10,20,40,0.8)',
            border:'1px solid rgba(255,255,255,0.06)',
          }}>
            <p style={{ fontSize:12, color:'#8DA5C0', fontWeight:600,
              letterSpacing:'0.08em', textTransform:'uppercase', marginBottom:16 }}>
              🔍 Detected Findings
            </p>
            <div style={{ display:'flex', flexDirection:'column', gap:8, marginBottom:28 }}>
              {result.findings?.map((f, i) => (
                <div key={i} style={{
                  display:'flex', alignItems:'center', gap:12,
                  padding:'12px 14px', borderRadius:10,
                  background:'rgba(255,255,255,0.03)',
                  border:'1px solid rgba(255,255,255,0.06)',
                }}>
                  <div style={{ width:6, height:6, borderRadius:'50%',
                    background: isAffected ? '#FF3366' : '#00E87A',
                    boxShadow: `0 0 8px ${isAffected ? '#FF3366' : '#00E87A'}`,
                    flexShrink:0 }}/>
                  <p style={{ color:'#C8D8E8', fontSize:14 }}>{f}</p>
                </div>
              ))}
            </div>

            {/* Mini confidence bar */}
            <div>
              <div style={{ display:'flex', justifyContent:'space-between', marginBottom:8 }}>
                <span style={{ fontSize:12, color:'#8DA5C0' }}>Model Confidence</span>
                <span style={{ fontSize:12, color:'#00D4FF', fontWeight:700 }}>
                  {Math.round(result.confidence * 100)}%
                </span>
              </div>
              <div style={{ height:6, borderRadius:3, background:'rgba(255,255,255,0.06)', overflow:'hidden' }}>
                <div style={{
                  height:'100%', borderRadius:3,
                  width:`${result.confidence * 100}%`,
                  background:'linear-gradient(90deg, #0066FF, #00D4FF)',
                  transition:'width 1s ease',
                  boxShadow:'0 0 10px rgba(0,212,255,0.4)',
                }}/>
              </div>
            </div>
          </div>
        )}

        {/* ── HEATMAP TAB ── */}
        {tab === 'heatmap' && result.heatmap_base64 && (
          <div style={{
            borderRadius:16, padding:'24px',
            background:'rgba(10,20,40,0.8)',
            border:'1px solid rgba(255,255,255,0.06)',
          }}>
            <p style={{ fontSize:12, color:'#8DA5C0', fontWeight:600,
              letterSpacing:'0.08em', textTransform:'uppercase', marginBottom:16 }}>
              🗺 Grad-CAM Heatmap — Regions of Interest
            </p>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
              <div>
                <p style={{ fontSize:11, color:'#4A6080', marginBottom:8 }}>AI Heatmap Overlay</p>
                <img
                  src={`data:image/png;base64,${result.heatmap_base64}`}
                  alt="Grad-CAM heatmap"
                  style={{
                    width:'100%', borderRadius:12,
                    border:'1px solid rgba(0,212,255,0.2)',
                    boxShadow:'0 0 24px rgba(0,212,255,0.1)',
                  }}
                />
              </div>
              <div>
                <p style={{ fontSize:11, color:'#4A6080', marginBottom:8 }}>Heatmap Legend</p>
                <div style={{ borderRadius:12, padding:16, background:'rgba(255,255,255,0.03)',
                  border:'1px solid rgba(255,255,255,0.06)' }}>
                  <p style={{ fontSize:13, color:'#8DA5C0', lineHeight:1.7, marginBottom:16 }}>
                    Grad-CAM (Gradient-weighted Class Activation Mapping) highlights
                    regions that most influenced the AI's diagnosis.
                  </p>
                  {[
                    { color:'#FF0000', label:'Hot (High Attention)' },
                    { color:'#FF8000', label:'Warm (Medium Attention)' },
                    { color:'#FFFF00', label:'Neutral' },
                    { color:'#00FFFF', label:'Cool (Low Attention)' },
                    { color:'#0000FF', label:'Cold (Minimal Attention)' },
                  ].map(l => (
                    <div key={l.label} style={{ display:'flex', alignItems:'center', gap:10, marginBottom:8 }}>
                      <div style={{ width:20, height:12, borderRadius:3, background:l.color,
                        flexShrink:0 }}/>
                      <span style={{ fontSize:12, color:'#8DA5C0' }}>{l.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── LAB VALUES TAB ── */}
        {tab === 'lab values' && (
          <div style={{
            borderRadius:16, padding:'24px',
            background:'rgba(10,20,40,0.8)',
            border:'1px solid rgba(255,255,255,0.06)',
          }}>
            <p style={{ fontSize:12, color:'#8DA5C0', fontWeight:600,
              letterSpacing:'0.08em', textTransform:'uppercase', marginBottom:16 }}>
              🧪 Lab Values Analysis
            </p>
            <LabTable values={result.lab_values} />
          </div>
        )}

        {/* ── DISCLAIMER ── */}
        <div style={{
          marginTop:28, padding:'16px 20px', borderRadius:14,
          background:'rgba(255,140,66,0.06)',
          border:'1px solid rgba(255,140,66,0.2)',
          color:'#B87940', fontSize:12, lineHeight:1.7,
        }}>
          {result.disclaimer}
        </div>
      </div>
    </div>
  )
}
