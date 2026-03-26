import { useState, useRef, useEffect } from 'react'
import axios from 'axios'

function HexBg() {
  return (
    <div style={{ position:'fixed', inset:0, pointerEvents:'none', zIndex:0 }}>
      <svg width="100%" height="100%" style={{ opacity:0.05 }}>
        <defs>
          <pattern id="hex-login" x="0" y="0" width="60" height="52" patternUnits="userSpaceOnUse">
            <polygon points="30,2 58,17 58,47 30,62 2,47 2,17"
              fill="none" stroke="#00D4FF" strokeWidth="0.8"/>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#hex-login)"/>
      </svg>
      {/* Glows */}
      <div style={{ position:'absolute', top:'-10%', left:'-5%', width:500, height:500,
        borderRadius:'50%', background:'radial-gradient(circle, rgba(0,212,255,0.08) 0%, transparent 70%)',
        animation:'pulse-glow 4s ease-in-out infinite' }}/>
      <div style={{ position:'absolute', bottom:'10%', right:'-5%', width:400, height:400,
        borderRadius:'50%', background:'radial-gradient(circle, rgba(0,102,255,0.08) 0%, transparent 70%)',
        animation:'pulse-glow 4s ease-in-out infinite', animationDelay:'2s' }}/>
      <style>{`@keyframes pulse-glow{0%,100%{opacity:.5}50%{opacity:1}}`}</style>
    </div>
  )
}

// ── OTP Input — 6 individual boxes ──────────────────────────────────────────
function OTPBoxes({ value, onChange, onComplete }) {
  const refs = useRef([])
  const digits = (value + '      ').slice(0, 6).split('')

  const handleKey = (i, e) => {
    if (e.key === 'Backspace') {
      const next = value.slice(0, i) + value.slice(i + 1)
      onChange(next)
      if (i > 0) refs.current[i - 1]?.focus()
    }
  }

  const handleInput = (i, e) => {
    const ch = e.target.value.replace(/\D/g, '').slice(-1)
    if (!ch) return
    const arr = (value + '      ').slice(0, 6).split('')
    arr[i] = ch
    const next = arr.join('').replace(/ /g, '')
    onChange(next)
    if (i < 5) refs.current[i + 1]?.focus()
    if (next.length === 6) onComplete?.(next)
  }

  const handlePaste = (e) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (pasted) {
      onChange(pasted)
      if (pasted.length === 6) onComplete?.(pasted)
      refs.current[Math.min(pasted.length, 5)]?.focus()
    }
    e.preventDefault()
  }

  return (
    <div style={{ display:'flex', gap:10, justifyContent:'center' }}>
      {[0,1,2,3,4,5].map(i => (
        <input
          key={i}
          ref={el => refs.current[i] = el}
          type="text" inputMode="numeric" maxLength={1}
          value={digits[i] === ' ' ? '' : digits[i]}
          onChange={e => handleInput(i, e)}
          onKeyDown={e => handleKey(i, e)}
          onPaste={handlePaste}
          style={{
            width:48, height:56, textAlign:'center',
            fontSize:24, fontWeight:800, fontFamily:'Syne',
            borderRadius:12,
            background: digits[i] !== ' ' && digits[i]
              ? 'rgba(0,212,255,0.12)' : 'rgba(255,255,255,0.04)',
            border: `2px solid ${digits[i] !== ' ' && digits[i]
              ? 'rgba(0,212,255,0.5)' : 'rgba(255,255,255,0.1)'}`,
            color:'#EEF4FF', outline:'none',
            transition:'all 0.2s',
          }}
        />
      ))}
    </div>
  )
}

export default function LoginPage({ onLogin }) {
  const [step, setStep]         = useState('contact')  // 'contact' | 'otp'
  const [contact, setContact]   = useState('')
  const [otp, setOtp]           = useState('')
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState('')
  const [success, setSuccess]   = useState('')
  const [resendIn, setResendIn] = useState(0)
  const timerRef = useRef(null)

  // Countdown for resend
  useEffect(() => {
    if (resendIn > 0) {
      timerRef.current = setTimeout(() => setResendIn(r => r - 1), 1000)
    }
    return () => clearTimeout(timerRef.current)
  }, [resendIn])

  const isEmail = contact.includes('@')
  const isPhone = /^\+?\d{10,15}$/.test(contact.replace(/\s/g, ''))
  const validContact = isEmail || isPhone

  const sendOTP = async () => {
    if (!validContact) { setError('Enter a valid email or phone number (+91XXXXXXXXXX)'); return }
    setLoading(true); setError(''); setSuccess('')
    try {
      const { data } = await axios.post('/api/auth/send-otp', { contact: contact.trim() })
      setSuccess(data.message)
      setStep('otp')
      setResendIn(60)
    } catch (e) {
      setError(e.response?.data?.detail || 'Failed to send OTP. Check backend.')
    } finally {
      setLoading(false)
    }
  }

  const verifyOTP = async (otpVal) => {
    const code = otpVal || otp
    if (code.length !== 6) { setError('Enter all 6 digits'); return }
    setLoading(true); setError('')
    try {
      const { data } = await axios.post('/api/auth/verify-otp',
        { contact: contact.trim(), otp: code },
        { withCredentials: true }
      )
      setSuccess('Login successful!')
      setTimeout(() => onLogin({ contact: data.contact, token: data.token }), 600)
    } catch (e) {
      setError(e.response?.data?.detail || 'Invalid OTP')
      setOtp('')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center',
      background:'#050911', position:'relative', padding:24,
    }}>
      <HexBg />

      <div style={{
        position:'relative', zIndex:1,
        width:'100%', maxWidth:420,
        borderRadius:24,
        background:'rgba(10,20,40,0.9)',
        backdropFilter:'blur(24px)',
        border:'1px solid rgba(0,212,255,0.15)',
        boxShadow:'0 0 60px rgba(0,212,255,0.08), 0 24px 64px rgba(0,0,0,0.5)',
        padding:'40px 36px',
        animation:'fade-up 0.5s ease both',
      }}>

        {/* Back Button */}
        <button onClick={() => window.location.reload()} style={{
          position:'absolute', top:20, left:20,
          background:'none', border:'none', color:'#8DA5C0',
          cursor:'pointer', fontSize:14, fontFamily:'DM Sans',
          display:'flex', alignItems:'center', gap:6,
          transition:'color 0.2s', zIndex:10
        }}
        onMouseEnter={e => e.currentTarget.style.color='#EEF4FF'}
        onMouseLeave={e => e.currentTarget.style.color='#8DA5C0'}
        >
          ← Back
        </button>

        {/* Logo */}
        <div style={{ textAlign:'center', marginBottom:32 }}>
          <div style={{
            width:56, height:56, borderRadius:16, margin:'0 auto 14px',
            background:'linear-gradient(135deg, #00D4FF22, #0066FF22)',
            border:'1px solid rgba(0,212,255,0.3)',
            display:'flex', alignItems:'center', justifyContent:'center',
            fontSize:28, boxShadow:'0 0 24px rgba(0,212,255,0.2)',
          }}>⚕</div>
          <h1 style={{ fontFamily:'Syne', fontWeight:800, fontSize:28, color:'#EEF4FF', margin:0 }}>
            Ur<span style={{ color:'#00D4FF' }}>Doc</span>
          </h1>
          <p style={{ color:'#8DA5C0', fontSize:13, marginTop:6 }}>
            AI Medical Diagnostics
          </p>
        </div>

        {/* Step: Enter contact */}
        {step === 'contact' && (
          <>
            <p style={{ fontFamily:'Syne', fontWeight:700, fontSize:17,
              color:'#EEF4FF', marginBottom:6 }}>Sign In</p>
            <p style={{ color:'#8DA5C0', fontSize:13, marginBottom:24, lineHeight:1.6 }}>
              Enter your email or phone number. We'll send you a one-time password.
            </p>

            <label style={{ fontSize:11, color:'#8DA5C0', fontWeight:600,
              letterSpacing:'0.08em', textTransform:'uppercase', display:'block', marginBottom:8 }}>
              Email or Phone
            </label>
            <input
              type="text"
              value={contact}
              onChange={e => { setContact(e.target.value); setError('') }}
              onKeyDown={e => e.key === 'Enter' && sendOTP()}
              placeholder="name@email.com  or  +91XXXXXXXXXX"
              autoFocus
              style={{
                width:'100%', padding:'12px 14px', borderRadius:12,
                background:'rgba(255,255,255,0.05)',
                border:`1px solid ${validContact ? 'rgba(0,212,255,0.4)' : 'rgba(255,255,255,0.1)'}`,
                color:'#EEF4FF', fontSize:14, outline:'none',
                fontFamily:'DM Sans', marginBottom:20,
                transition:'border-color 0.2s',
              }}
            />

            {error && <p style={{ color:'#FF6688', fontSize:13, marginBottom:14 }}>⚠ {error}</p>}

            <button onClick={sendOTP} disabled={loading || !validContact} style={{
              width:'100%', padding:'13px', borderRadius:12,
              background: validContact
                ? 'linear-gradient(135deg, #00D4FF, #0066FF)'
                : 'rgba(255,255,255,0.06)',
              border:'none', color: validContact ? '#fff' : '#4A6080',
              fontFamily:'Syne', fontWeight:700, fontSize:15,
              cursor: validContact ? 'pointer' : 'not-allowed',
              boxShadow: validContact ? '0 0 24px rgba(0,212,255,0.25)' : 'none',
              transition:'all 0.2s',
            }}>
              {loading ? 'Sending OTP...' : 'Send OTP →'}
            </button>
          </>
        )}

        {/* Step: Enter OTP */}
        {step === 'otp' && (
          <>
            <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:20 }}>
              <button onClick={() => { setStep('contact'); setOtp(''); setError('') }}
                style={{ background:'none', border:'none', color:'#8DA5C0',
                  cursor:'pointer', fontSize:18, lineHeight:1, padding:4 }}>←</button>
              <div>
                <p style={{ fontFamily:'Syne', fontWeight:700, fontSize:17, color:'#EEF4FF', margin:0 }}>
                  Verify OTP
                </p>
                <p style={{ color:'#8DA5C0', fontSize:12, margin:0 }}>
                  Sent to {isEmail ? contact : contact.slice(0,-4)+'XXXX'}
                </p>
              </div>
            </div>

            {success && !error && (
              <div style={{
                padding:'10px 14px', borderRadius:10, marginBottom:18,
                background:'rgba(0,232,122,0.08)', border:'1px solid rgba(0,232,122,0.2)',
                color:'#00E87A', fontSize:13,
              }}>✓ {success}</div>
            )}

            <p style={{ color:'#8DA5C0', fontSize:13, marginBottom:20, textAlign:'center' }}>
              Enter the 6-digit code
            </p>

            <OTPBoxes value={otp} onChange={setOtp} onComplete={verifyOTP} />

            {error && (
              <p style={{ color:'#FF6688', fontSize:13, marginTop:14, textAlign:'center' }}>
                ⚠ {error}
              </p>
            )}

            <button onClick={() => verifyOTP()} disabled={loading || otp.length !== 6} style={{
              width:'100%', marginTop:24, padding:'13px', borderRadius:12,
              background: otp.length === 6
                ? 'linear-gradient(135deg, #00D4FF, #0066FF)'
                : 'rgba(255,255,255,0.06)',
              border:'none', color: otp.length === 6 ? '#fff' : '#4A6080',
              fontFamily:'Syne', fontWeight:700, fontSize:15,
              cursor: otp.length === 6 ? 'pointer' : 'not-allowed',
              boxShadow: otp.length === 6 ? '0 0 24px rgba(0,212,255,0.25)' : 'none',
              transition:'all 0.2s',
            }}>
              {loading ? 'Verifying...' : 'Verify & Sign In →'}
            </button>

            {/* Resend */}
            <div style={{ textAlign:'center', marginTop:16 }}>
              {resendIn > 0 ? (
                <p style={{ color:'#4A6080', fontSize:13 }}>
                  Resend OTP in {resendIn}s
                </p>
              ) : (
                <button onClick={sendOTP} style={{
                  background:'none', border:'none', color:'#00D4FF',
                  fontSize:13, cursor:'pointer', fontFamily:'DM Sans',
                  textDecoration:'underline',
                }}>
                  Resend OTP
                </button>
              )}
            </div>
          </>
        )}

        {/* Dev hint */}
        <p style={{
          textAlign:'center', color:'#2A4060', fontSize:11,
          marginTop:24, lineHeight:1.6,
        }}>
          No SMTP configured? OTP prints to backend console.
        </p>
      </div>
    </div>
  )
}
