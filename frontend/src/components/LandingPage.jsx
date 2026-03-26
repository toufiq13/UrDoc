import { useEffect, useRef, useState } from 'react'

const FEATURES = [
  { icon: '🫁', title: 'Chest X-ray', desc: 'Pneumonia, TB, COVID-19, Cardiomegaly' },
  { icon: '🦴', title: 'Bone X-ray',  desc: 'Fractures, Arthritis, Osteoporosis' },
  { icon: '🧠', title: 'Brain MRI',   desc: 'Tumors, Alzheimer\'s indicators' },
  { icon: '🫀', title: 'ECG Analysis',desc: 'Arrhythmia, Heart attack signs' },
  { icon: '🩺', title: 'Skin Image',  desc: 'Melanoma, Lesion classification' },
  { icon: '🧪', title: 'Lab Reports', desc: 'Blood panel, Thyroid, Metabolic' },
]

const STATS = [
  { value: '6+',   label: 'Scan Types' },
  { value: '80%+', label: 'Accuracy' },
  { value: '< 10s',label: 'Analysis Time' },
  { value: 'Free', label: 'Open Source' },
]

function HexGrid() {
  return (
    <div style={{ position:'absolute', inset:0, overflow:'hidden', pointerEvents:'none' }}>
      <svg width="100%" height="100%" style={{ opacity:0.06 }}>
        <defs>
          <pattern id="hex" x="0" y="0" width="60" height="52" patternUnits="userSpaceOnUse">
            <polygon points="30,2 58,17 58,47 30,62 2,47 2,17"
              fill="none" stroke="#00D4FF" strokeWidth="0.8"/>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#hex)"/>
      </svg>
    </div>
  )
}

function PulsingOrb({ size, x, y, color, delay }) {
  return (
    <div style={{
      position: 'absolute', left: x, top: y,
      width: size, height: size,
      borderRadius: '50%',
      background: `radial-gradient(circle, ${color}33 0%, transparent 70%)`,
      animation: `pulse-orb ${3 + delay}s ease-in-out infinite`,
      animationDelay: `${delay}s`,
    }}>
      <style>{`
        @keyframes pulse-orb {
          0%,100%{transform:scale(1);opacity:0.4}
          50%{transform:scale(1.2);opacity:0.8}
        }
      `}</style>
    </div>
  )
}

function AnimatedCounter({ target, suffix = '' }) {
  const [count, setCount] = useState(0)
  const ref = useRef(null)
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        const num = parseFloat(target)
        if (isNaN(num)) { setCount(target); return }
        let start = 0
        const step = num / 40
        const timer = setInterval(() => {
          start += step
          if (start >= num) { setCount(target); clearInterval(timer) }
          else setCount(Math.floor(start) + suffix)
        }, 30)
      }
    })
    if (ref.current) obs.observe(ref.current)
    return () => obs.disconnect()
  }, [target, suffix])
  return <span ref={ref}>{count || '0' + suffix}</span>
}

export default function LandingPage({ onStart }) {
  const [hovered, setHovered] = useState(null)

  return (
    <div style={{ minHeight:'100vh', background:'#050911', overflow:'hidden' }}>

      {/* ── NAV ── */}
      <nav style={{
        position:'fixed', top:0, left:0, right:0, zIndex:100,
        display:'flex', alignItems:'center', justifyContent:'space-between',
        padding:'0 48px', height:'68px',
        background:'rgba(5,9,17,0.85)',
        backdropFilter:'blur(20px)',
        borderBottom:'1px solid rgba(0,212,255,0.1)',
      }}>
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          <div style={{
            width:34, height:34, borderRadius:10,
            background:'linear-gradient(135deg, #00D4FF, #0066FF)',
            display:'flex', alignItems:'center', justifyContent:'center',
            fontSize:18, boxShadow:'0 0 16px rgba(0,212,255,0.4)',
          }}>⚕</div>
          <span style={{ fontFamily:'Syne', fontWeight:800, fontSize:20, color:'#EEF4FF' }}>
            Ur<span style={{ color:'#00D4FF' }}>Doc</span>
          </span>
        </div>
        <div style={{ display:'flex', gap:8 }}>
          <button onClick={onStart} style={{
            padding:'9px 24px', borderRadius:100,
            background:'linear-gradient(135deg, #00D4FF, #0066FF)',
            border:'none', color:'#fff', fontFamily:'Syne',
            fontWeight:700, fontSize:13, cursor:'pointer',
            boxShadow:'0 0 20px rgba(0,212,255,0.3)',
            transition:'all 0.2s',
          }}>
            Launch Analysis →
          </button>
        </div>
      </nav>

      {/* ── HERO ── */}
      <section style={{
        minHeight:'100vh', display:'flex', flexDirection:'column',
        alignItems:'center', justifyContent:'center',
        position:'relative', padding:'120px 24px 80px',
        textAlign:'center',
      }}>
        <HexGrid />
        <PulsingOrb size={600} x="-10%" y="-20%" color="#00D4FF" delay={0} />
        <PulsingOrb size={400} x="70%"  y="60%"  color="#0066FF" delay={1.5} />
        <PulsingOrb size={300} x="30%"  y="70%"  color="#00F5C8" delay={0.8} />

        {/* Scan line effect */}
        <div style={{
          position:'absolute', inset:0, overflow:'hidden', pointerEvents:'none',
        }}>
          <div style={{
            position:'absolute', left:0, right:0, height:'2px',
            background:'linear-gradient(90deg, transparent, rgba(0,212,255,0.4), transparent)',
            animation:'scan-line 4s linear infinite',
            animationDelay:'1s',
          }}/>
        </div>

        {/* Badge */}
        <div style={{
          display:'inline-flex', alignItems:'center', gap:8,
          padding:'6px 16px', borderRadius:100,
          background:'rgba(0,212,255,0.08)',
          border:'1px solid rgba(0,212,255,0.2)',
          fontSize:12, color:'#00D4FF', fontWeight:600,
          letterSpacing:'0.08em', textTransform:'uppercase',
          marginBottom:28,
          animation:'fade-up 0.5s ease both',
        }}>
          <span style={{ width:6, height:6, borderRadius:'50%', background:'#00F5C8',
            boxShadow:'0 0 8px #00F5C8', display:'inline-block',
            animation:'blink 1.5s ease infinite' }}/>
          AI-Powered Medical Diagnostics — Research Tool
        </div>

        {/* Headline */}
        <h1 style={{
          fontFamily:'Syne', fontWeight:800,
          fontSize:'clamp(38px, 7vw, 80px)',
          lineHeight:1.05,
          color:'#EEF4FF',
          maxWidth:820,
          animation:'fade-up 0.6s ease both 0.1s',
          marginBottom:8,
        }}>
          Your Medical Scans,{' '}
          <span style={{
            background:'linear-gradient(135deg, #00D4FF, #00F5C8)',
            WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent',
          }}>Decoded by AI</span>
        </h1>

        <p style={{
          fontSize:'clamp(15px, 2vw, 19px)', color:'#8DA5C0',
          maxWidth:600, lineHeight:1.7,
          animation:'fade-up 0.6s ease both 0.2s',
          marginBottom:40,
        }}>
          Upload any medical image or lab report. UrDoc's multi-modal AI pipeline
          detects diseases, generates visual heatmaps, and delivers a full diagnostic report in seconds.
        </p>

        {/* CTA Buttons */}
        <div style={{
          display:'flex', gap:14, flexWrap:'wrap', justifyContent:'center',
          animation:'fade-up 0.6s ease both 0.3s',
          marginBottom:72,
        }}>
          <button onClick={onStart} style={{
            padding:'14px 36px', borderRadius:100,
            background:'linear-gradient(135deg, #00D4FF, #0066FF)',
            border:'none', color:'#fff',
            fontFamily:'Syne', fontWeight:700, fontSize:15,
            cursor:'pointer', letterSpacing:'0.02em',
            boxShadow:'0 0 32px rgba(0,212,255,0.35)',
            transition:'all 0.25s',
          }}
          onMouseEnter={e => { e.currentTarget.style.transform='translateY(-2px)'; e.currentTarget.style.boxShadow='0 0 48px rgba(0,212,255,0.5)' }}
          onMouseLeave={e => { e.currentTarget.style.transform=''; e.currentTarget.style.boxShadow='0 0 32px rgba(0,212,255,0.35)' }}
          >
            Start Diagnosis →
          </button>
          <button style={{
            padding:'14px 36px', borderRadius:100,
            background:'transparent',
            border:'1px solid rgba(0,212,255,0.25)',
            color:'#8DA5C0', fontFamily:'Syne', fontWeight:600,
            fontSize:15, cursor:'pointer', transition:'all 0.25s',
          }}
          onMouseEnter={e => { e.currentTarget.style.borderColor='rgba(0,212,255,0.5)'; e.currentTarget.style.color='#EEF4FF' }}
          onMouseLeave={e => { e.currentTarget.style.borderColor='rgba(0,212,255,0.25)'; e.currentTarget.style.color='#8DA5C0' }}
          >
            View on GitHub
          </button>
        </div>

        {/* Stats */}
        <div style={{
          display:'flex', gap:32, flexWrap:'wrap', justifyContent:'center',
          animation:'fade-up 0.6s ease both 0.4s',
        }}>
          {STATS.map(s => (
            <div key={s.label} style={{ textAlign:'center' }}>
              <div style={{ fontFamily:'Syne', fontWeight:800, fontSize:28, color:'#00D4FF',
                textShadow:'0 0 16px rgba(0,212,255,0.4)' }}>
                {s.value}
              </div>
              <div style={{ fontSize:12, color:'#4A6080', fontWeight:500, marginTop:2 }}>{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── FEATURES GRID ── */}
      <section style={{ padding:'80px 48px', maxWidth:1100, margin:'0 auto' }}>
        <div style={{ textAlign:'center', marginBottom:56 }}>
          <h2 style={{ fontFamily:'Syne', fontWeight:800, fontSize:'clamp(28px,4vw,44px)', color:'#EEF4FF' }}>
            6 Scan Types.{' '}
            <span style={{ color:'#00D4FF' }}>One Platform.</span>
          </h2>
          <p style={{ color:'#8DA5C0', marginTop:12, fontSize:16 }}>
            Multi-modal AI routes your file to the correct diagnostic pipeline automatically.
          </p>
        </div>

        <div style={{
          display:'grid',
          gridTemplateColumns:'repeat(auto-fit, minmax(280px, 1fr))',
          gap:20,
        }}>
          {FEATURES.map((f, i) => (
            <div key={f.title}
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
              style={{
                padding:'28px 24px',
                borderRadius:16,
                background: hovered === i
                  ? 'rgba(0,212,255,0.07)'
                  : 'rgba(10,20,40,0.7)',
                border: `1px solid ${hovered === i ? 'rgba(0,212,255,0.3)' : 'rgba(255,255,255,0.06)'}`,
                backdropFilter:'blur(12px)',
                cursor:'default',
                transition:'all 0.3s',
                transform: hovered === i ? 'translateY(-4px)' : 'none',
                boxShadow: hovered === i ? '0 0 32px rgba(0,212,255,0.1)' : 'none',
                animationDelay: `${i * 0.05}s`,
              }}>
              <div style={{ fontSize:36, marginBottom:12 }}>{f.icon}</div>
              <h3 style={{ fontFamily:'Syne', fontWeight:700, fontSize:17, color:'#EEF4FF', marginBottom:6 }}>
                {f.title}
              </h3>
              <p style={{ color:'#8DA5C0', fontSize:13, lineHeight:1.6 }}>{f.desc}</p>
              {hovered === i && (
                <div style={{ marginTop:14, display:'flex', alignItems:'center', gap:6,
                  color:'#00D4FF', fontSize:12, fontWeight:600 }}>
                  <span>Supported</span>
                  <span style={{ width:6,height:6,borderRadius:'50%',background:'#00F5C8',
                    boxShadow:'0 0 6px #00F5C8', display:'inline-block' }}/>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section style={{ padding:'80px 48px', maxWidth:900, margin:'0 auto' }}>
        <h2 style={{ fontFamily:'Syne', fontWeight:800, fontSize:'clamp(24px,3.5vw,40px)',
          color:'#EEF4FF', textAlign:'center', marginBottom:52 }}>
          How It Works
        </h2>
        {[
          { n:'01', t:'Upload Your File', d:'Drag-and-drop any medical image (X-ray, MRI, ECG, skin photo) or a lab report PDF.' },
          { n:'02', t:'Auto-Classification', d:'The AI pipeline detects the file type and routes it to the disease-specific model automatically.' },
          { n:'03', t:'Deep Analysis', d:'CNN / ViT models run inference. Grad-CAM generates a heatmap highlighting the affected region.' },
          { n:'04', t:'LLM Synthesis', d:'Findings are passed to a medical LLM with RAG for a plain-English verdict, severity, and specialist recommendation.' },
        ].map((s, i) => (
          <div key={s.n} style={{
            display:'flex', gap:28, alignItems:'flex-start',
            marginBottom:36, paddingBottom:36,
            borderBottom: i < 3 ? '1px solid rgba(255,255,255,0.05)' : 'none',
          }}>
            <div style={{
              minWidth:56, height:56, borderRadius:14,
              background:'linear-gradient(135deg, rgba(0,212,255,0.15), rgba(0,102,255,0.15))',
              border:'1px solid rgba(0,212,255,0.2)',
              display:'flex', alignItems:'center', justifyContent:'center',
              fontFamily:'Syne', fontWeight:800, fontSize:18, color:'#00D4FF',
            }}>{s.n}</div>
            <div>
              <h3 style={{ fontFamily:'Syne', fontWeight:700, fontSize:18, color:'#EEF4FF', marginBottom:6 }}>{s.t}</h3>
              <p style={{ color:'#8DA5C0', fontSize:14, lineHeight:1.7 }}>{s.d}</p>
            </div>
          </div>
        ))}
      </section>

      {/* ── DISCLAIMER ── */}
      <div style={{
        margin:'0 48px 60px', padding:'20px 24px',
        borderRadius:14, background:'rgba(255,140,66,0.06)',
        border:'1px solid rgba(255,140,66,0.2)',
        color:'#B87940', fontSize:13, lineHeight:1.6, textAlign:'center',
      }}>
        ⚠️ <strong>Research & Educational Use Only.</strong> UrDoc is not a substitute for professional
        medical diagnosis. Always consult a qualified healthcare professional.
      </div>

      {/* ── FOOTER ── */}
      <footer style={{
        borderTop:'1px solid rgba(255,255,255,0.05)',
        padding:'28px 48px',
        display:'flex', justifyContent:'space-between', alignItems:'center',
        flexWrap:'wrap', gap:12,
      }}>
        <span style={{ fontFamily:'Syne', fontWeight:700, color:'#4A6080' }}>
          Ur<span style={{ color:'#00D4FF' }}>Doc</span> v1.0
        </span>
        <span style={{ color:'#4A6080', fontSize:13 }}>
          B.Tech CSE (AI-ML) Mini Project · 2026
        </span>
      </footer>
    </div>
  )
}
