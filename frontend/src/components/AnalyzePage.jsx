import { useState, useRef, useCallback, useEffect } from 'react'
import axios from 'axios'

const INPUT_TYPES = [
  { icon:'🫁', label:'Chest X-ray' },
  { icon:'🦴', label:'Bone X-ray' },
  { icon:'🧠', label:'Brain MRI' },
  { icon:'🫀', label:'ECG' },
  { icon:'🩺', label:'Skin Image' },
  { icon:'🧪', label:'Lab Report PDF' },
]

function CameraModal({ onCapture, onClose }) {
  const videoRef  = useRef(null)
  const canvasRef = useRef(null)
  const streamRef = useRef(null)
  const [ready, setReady]       = useState(false)
  const [error, setError]       = useState('')
  const [captured, setCaptured] = useState(null)
  const [facing, setFacing]     = useState('environment')

  const startCamera = async (mode) => {
    try {
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop())
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: mode, width:{ideal:1280}, height:{ideal:720} }, audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        videoRef.current.onloadedmetadata = () => { videoRef.current.play(); setReady(true) }
      }
    } catch (e) { setError('Camera access denied. Please allow camera permissions.') }
  }

  useEffect(() => { startCamera('environment'); return () => streamRef.current?.getTracks().forEach(t=>t.stop()) }, [])

  const flipCamera = () => {
    const next = facing==='environment'?'user':'environment'
    setFacing(next); setCaptured(null); setReady(false); startCamera(next)
  }

  const capture = () => {
    const v=videoRef.current, c=canvasRef.current; if(!v||!c) return
    c.width=v.videoWidth; c.height=v.videoHeight
    c.getContext('2d').drawImage(v,0,0)
    c.toBlob(blob => { setCaptured({ blob, url: URL.createObjectURL(blob) }) }, 'image/jpeg', 0.92)
  }

  const confirm = () => {
    if (!captured) return
    onCapture(new File([captured.blob], `capture_${Date.now()}.jpg`, {type:'image/jpeg'}), captured.url)
  }

  return (
    <div style={{ position:'fixed',inset:0,zIndex:1000,background:'rgba(5,9,17,0.97)',
      backdropFilter:'blur(8px)',display:'flex',flexDirection:'column',
      alignItems:'center',justifyContent:'center',padding:16 }}>
      <div style={{ width:'100%',maxWidth:520,borderRadius:20,
        background:'rgba(10,20,40,0.95)',border:'1px solid rgba(0,212,255,0.2)',
        overflow:'hidden',boxShadow:'0 0 60px rgba(0,212,255,0.1)' }}>
        <div style={{ padding:'16px 20px',display:'flex',justifyContent:'space-between',
          alignItems:'center',borderBottom:'1px solid rgba(255,255,255,0.06)' }}>
          <div>
            <p style={{ fontFamily:'Syne',fontWeight:700,color:'#EEF4FF',fontSize:16,margin:0 }}>
              📷 Camera Capture
            </p>
            <p style={{ color:'#8DA5C0',fontSize:12,margin:0 }}>
              Hold your document steady in frame
            </p>
          </div>
          <button onClick={onClose} style={{ background:'rgba(255,255,255,0.06)',
            border:'1px solid rgba(255,255,255,0.1)',borderRadius:8,
            color:'#8DA5C0',cursor:'pointer',padding:'6px 12px',fontSize:13 }}>✕</button>
        </div>

        <div style={{ position:'relative',background:'#000',aspectRatio:'4/3' }}>
          {error ? (
            <div style={{ position:'absolute',inset:0,display:'flex',
              flexDirection:'column',alignItems:'center',justifyContent:'center',gap:12 }}>
              <div style={{ fontSize:40 }}>🚫</div>
              <p style={{ color:'#FF6688',fontSize:13,textAlign:'center',maxWidth:280,padding:16 }}>{error}</p>
            </div>
          ) : (
            <>
              <video ref={videoRef} style={{ width:'100%',height:'100%',objectFit:'cover',
                display:captured?'none':'block' }} playsInline muted/>
              {captured && <img src={captured.url} style={{ width:'100%',height:'100%',objectFit:'cover' }} alt="Captured"/>}
              {!captured && ready && (
                <div style={{ position:'absolute',inset:'8%',border:'2px solid rgba(0,212,255,0.5)',
                  borderRadius:12,pointerEvents:'none' }}>
                  <div style={{ position:'absolute',left:0,right:0,height:2,
                    background:'linear-gradient(90deg,transparent,rgba(0,212,255,0.6),transparent)',
                    animation:'scan-line 2s linear infinite' }}/>
                </div>
              )}
              {!ready && !error && (
                <div style={{ position:'absolute',inset:0,display:'flex',alignItems:'center',justifyContent:'center' }}>
                  <div style={{ width:36,height:36,borderRadius:'50%',border:'3px solid transparent',
                    borderTopColor:'#00D4FF',animation:'spin 0.8s linear infinite' }}/>
                </div>
              )}
            </>
          )}
          <canvas ref={canvasRef} style={{ display:'none' }}/>
        </div>

        <div style={{ padding:'14px 20px',display:'flex',gap:10,justifyContent:'center',
          borderTop:'1px solid rgba(255,255,255,0.06)' }}>
          {!captured ? (
            <>
              <button onClick={flipCamera} style={{ padding:'10px 18px',borderRadius:10,
                background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',
                color:'#8DA5C0',cursor:'pointer',fontSize:13,fontFamily:'DM Sans' }}>🔄 Flip</button>
              <button onClick={capture} disabled={!ready||!!error} style={{
                flex:1,padding:'12px',borderRadius:10,border:'none',
                background:ready&&!error?'linear-gradient(135deg,#00D4FF,#0066FF)':'rgba(255,255,255,0.06)',
                color:ready&&!error?'#fff':'#4A6080',fontFamily:'Syne',fontWeight:700,fontSize:15,
                cursor:ready&&!error?'pointer':'not-allowed',
                boxShadow:ready&&!error?'0 0 20px rgba(0,212,255,0.3)':'none' }}>📸 Capture</button>
            </>
          ) : (
            <>
              <button onClick={() => setCaptured(null)} style={{ padding:'10px 22px',borderRadius:10,
                background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',
                color:'#8DA5C0',cursor:'pointer',fontSize:13,fontFamily:'DM Sans' }}>↺ Retake</button>
              <button onClick={confirm} style={{ flex:1,padding:'12px',borderRadius:10,border:'none',
                background:'linear-gradient(135deg,#00F5C8,#00D4FF)',color:'#050911',
                fontFamily:'Syne',fontWeight:800,fontSize:15,cursor:'pointer' }}>✓ Use This Photo</button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function Spinner() {
  return (
    <div style={{ display:'flex',flexDirection:'column',alignItems:'center',gap:24,padding:'40px 0' }}>
      <div style={{ position:'relative',width:80,height:80 }}>
        <div style={{ position:'absolute',inset:0,borderRadius:'50%',border:'2px solid transparent',
          borderTopColor:'#00D4FF',borderRightColor:'rgba(0,212,255,0.3)',animation:'spin 1s linear infinite' }}/>
        <div style={{ position:'absolute',inset:12,borderRadius:'50%',border:'2px solid transparent',
          borderBottomColor:'#00F5C8',borderLeftColor:'rgba(0,245,200,0.3)',
          animation:'spin 0.7s linear infinite reverse' }}/>
        <div style={{ position:'absolute',inset:0,display:'flex',alignItems:'center',justifyContent:'center',fontSize:24 }}>⚕</div>
      </div>
      <div style={{ textAlign:'center' }}>
        <p style={{ fontFamily:'Syne',fontWeight:700,color:'#EEF4FF',fontSize:18 }}>Analysing Your File</p>
        <p style={{ color:'#8DA5C0',fontSize:13,marginTop:6 }}>Running AI pipeline — this may take 10–30 seconds</p>
      </div>
      <div style={{ display:'flex',flexDirection:'column',gap:10,width:'100%',maxWidth:320 }}>
        {['Auto-detecting input type...','Running disease classifier...','Generating Grad-CAM heatmap...','LLM + RAG synthesis...'].map((s,i) => (
          <div key={s} style={{ display:'flex',alignItems:'center',gap:10,padding:'8px 16px',
            borderRadius:10,background:'rgba(0,212,255,0.04)',border:'1px solid rgba(0,212,255,0.1)',
            animation:`fade-up 0.4s ease both ${i*0.3+0.2}s` }}>
            <div style={{ width:6,height:6,borderRadius:'50%',background:'#00D4FF',
              boxShadow:'0 0 8px #00D4FF',animation:'blink 1.2s ease infinite',animationDelay:`${i*0.3}s` }}/>
            <span style={{ fontSize:12,color:'#8DA5C0' }}>{s}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function AnalyzePage({ onResult, onBack, user }) {
  const [file,setFile]           = useState(null)
  const [preview,setPreview]     = useState(null)
  const [dragging,setDragging]   = useState(false)
  const [loading,setLoading]     = useState(false)
  const [error,setError]         = useState('')
  const [age,setAge]             = useState('')
  const [gender,setGender]       = useState('')
  const [symptoms,setSymptoms]   = useState('')
  const [selType,setSelType]     = useState(null)
  const [showCam,setShowCam]     = useState(false)
  const [camOK,setCamOK]         = useState(false)
  const inputRef = useRef()

  useEffect(() => { setCamOK(!!(navigator.mediaDevices?.getUserMedia)) }, [])

  const handleFile = (f, previewUrl=null) => {
    if (!f) return
    setFile(f); setError('')
    if (previewUrl) { setPreview(previewUrl); return }
    if (f.type.startsWith('image/')) {
      const r=new FileReader(); r.onload=e=>setPreview(e.target.result); r.readAsDataURL(f)
    } else setPreview(null)
  }

  const onDrop = useCallback((e) => {
    e.preventDefault(); setDragging(false); handleFile(e.dataTransfer.files[0])
  }, [])

  const handleSubmit = async () => {
    if (!file) { setError('Please upload a file first.'); return }
    setLoading(true); setError('')
    const form = new FormData()
    form.append('file', file)
    if (age)      form.append('patient_age', age)
    if (gender)   form.append('patient_gender', gender)
    if (symptoms) form.append('symptoms', symptoms)
    try {
      const { data } = await axios.post('/api/analyze', form,
        { headers:{'Content-Type':'multipart/form-data'}, withCredentials:true, timeout:120000 })
      onResult(data)
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Analysis failed. Is the backend running?')
    } finally { setLoading(false) }
  }

  return (
    <div style={{ minHeight:'100vh',background:'#050911',paddingBottom:80 }}>
      {showCam && <CameraModal onCapture={(f,url)=>{handleFile(f,url);setShowCam(false)}} onClose={()=>setShowCam(false)}/>}

      <nav style={{ display:'flex',alignItems:'center',justifyContent:'space-between',
        padding:'0 40px',height:68,background:'rgba(5,9,17,0.9)',backdropFilter:'blur(20px)',
        borderBottom:'1px solid rgba(0,212,255,0.1)',position:'sticky',top:0,zIndex:100 }}>
        <button onClick={onBack} style={{ background:'none',border:'none',color:'#8DA5C0',
          fontSize:14,cursor:'pointer',fontFamily:'DM Sans' }}
          onMouseEnter={e=>e.currentTarget.style.color='#EEF4FF'}
          onMouseLeave={e=>e.currentTarget.style.color='#8DA5C0'}>← Back</button>
        <span style={{ fontFamily:'Syne',fontWeight:800,fontSize:20,color:'#EEF4FF' }}>
          Ur<span style={{ color:'#00D4FF' }}>Doc</span></span>
        {user && <span style={{ fontSize:12,color:'#4A6080',padding:'4px 10px',
          borderRadius:100,background:'rgba(0,212,255,0.06)',
          border:'1px solid rgba(0,212,255,0.12)' }}>{user.contact}</span>}
      </nav>

      <div style={{ maxWidth:860,margin:'0 auto',padding:'48px 24px 0' }}>
        <div style={{ marginBottom:36 }}>
          <h1 style={{ fontFamily:'Syne',fontWeight:800,fontSize:'clamp(24px,4vw,38px)',color:'#EEF4FF' }}>
            New Analysis</h1>
          <p style={{ color:'#8DA5C0',fontSize:15,marginTop:6 }}>Upload or capture a medical scan or lab report.</p>
        </div>

        {loading ? (
          <div style={{ borderRadius:20,border:'1px solid rgba(0,212,255,0.15)',
            background:'rgba(10,20,40,0.8)',backdropFilter:'blur(20px)',padding:'40px 24px' }}>
            <Spinner/>
          </div>
        ) : (
          <>
            <div style={{ display:'flex',gap:12,marginBottom:16 }}>
              {/* Drop zone */}
              <div onClick={()=>inputRef.current?.click()}
                onDrop={onDrop}
                onDragOver={e=>{e.preventDefault();setDragging(true)}}
                onDragLeave={()=>setDragging(false)}
                style={{ flex:1,borderRadius:18,cursor:'pointer',padding:'36px 20px',textAlign:'center',
                  border:`2px dashed ${dragging?'#00D4FF':file?'rgba(0,245,200,0.4)':'rgba(0,212,255,0.2)'}`,
                  background:dragging?'rgba(0,212,255,0.06)':'rgba(10,20,40,0.6)',
                  backdropFilter:'blur(12px)',transition:'all 0.3s' }}>
                <input ref={inputRef} type="file" accept="image/*,.pdf,.txt,.csv"
                  onChange={e=>handleFile(e.target.files[0])} style={{ display:'none' }}/>
                {file&&preview ? (
                  <div>
                    <img src={preview} alt="Preview" style={{ maxHeight:180,maxWidth:'100%',
                      borderRadius:10,marginBottom:12,objectFit:'contain',
                      border:'1px solid rgba(0,212,255,0.2)' }}/>
                    <p style={{ fontFamily:'Syne',fontWeight:700,color:'#00F5C8',fontSize:15 }}>✓ {file.name}</p>
                    <p style={{ color:'#8DA5C0',fontSize:12,marginTop:4 }}>{(file.size/1024/1024).toFixed(2)} MB · Click to replace</p>
                  </div>
                ) : file ? (
                  <div>
                    <div style={{ fontSize:40,marginBottom:10 }}>📄</div>
                    <p style={{ fontFamily:'Syne',fontWeight:700,color:'#00F5C8',fontSize:15 }}>✓ {file.name}</p>
                    <p style={{ color:'#8DA5C0',fontSize:12,marginTop:4 }}>Click to replace</p>
                  </div>
                ) : (
                  <>
                    <div style={{ width:60,height:60,borderRadius:16,margin:'0 auto 14px',
                      background:'rgba(0,212,255,0.08)',border:'1px solid rgba(0,212,255,0.2)',
                      display:'flex',alignItems:'center',justifyContent:'center',fontSize:26 }}>
                      {dragging?'⬇':'⬆'}</div>
                    <p style={{ fontFamily:'Syne',fontWeight:700,color:'#EEF4FF',fontSize:16 }}>
                      {dragging?'Drop here':'Drag & drop or click'}</p>
                    <p style={{ color:'#4A6080',fontSize:12,marginTop:6 }}>JPG, PNG · PDF, TXT</p>
                  </>
                )}
              </div>
              {/* Camera */}
              {camOK && (
                <button onClick={()=>setShowCam(true)} style={{ width:120,borderRadius:18,
                  padding:'20px 12px',background:'rgba(0,212,255,0.05)',
                  border:'2px dashed rgba(0,212,255,0.25)',color:'#00D4FF',cursor:'pointer',
                  display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:10,
                  transition:'all 0.2s' }}
                  onMouseEnter={e=>{e.currentTarget.style.background='rgba(0,212,255,0.1)';e.currentTarget.style.borderColor='rgba(0,212,255,0.5)'}}
                  onMouseLeave={e=>{e.currentTarget.style.background='rgba(0,212,255,0.05)';e.currentTarget.style.borderColor='rgba(0,212,255,0.25)'}}>
                  <span style={{ fontSize:32 }}>📷</span>
                  <span style={{ fontFamily:'Syne',fontWeight:700,fontSize:12,textAlign:'center',lineHeight:1.4 }}>Use Camera</span>
                </button>
              )}
            </div>

            {/* Type selector */}
            <p style={{ fontSize:11,color:'#8DA5C0',fontWeight:600,letterSpacing:'0.08em',
              textTransform:'uppercase',marginBottom:10 }}>Scan Type (optional — auto-detected)</p>
            <div style={{ display:'flex',gap:8,flexWrap:'wrap',marginBottom:24 }}>
              {INPUT_TYPES.map(t=>(
                <button key={t.label} onClick={()=>setSelType(selType===t.label?null:t.label)} style={{
                  padding:'7px 14px',borderRadius:100,fontSize:12,
                  border:`1px solid ${selType===t.label?'rgba(0,212,255,0.5)':'rgba(255,255,255,0.08)'}`,
                  background:selType===t.label?'rgba(0,212,255,0.1)':'transparent',
                  color:selType===t.label?'#00D4FF':'#8DA5C0',cursor:'pointer',
                  transition:'all 0.2s',fontFamily:'DM Sans' }}>{t.icon} {t.label}</button>
              ))}
            </div>

            {/* Patient info */}
            <div style={{ borderRadius:16,border:'1px solid rgba(255,255,255,0.06)',
              background:'rgba(10,20,40,0.7)',backdropFilter:'blur(12px)',
              padding:'22px',marginBottom:24 }}>
              <p style={{ fontFamily:'Syne',fontWeight:700,color:'#EEF4FF',fontSize:14,marginBottom:16 }}>
                Patient Context <span style={{ color:'#4A6080',fontWeight:400,fontSize:12 }}>(optional)</span></p>
              <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:14 }}>
                <div>
                  <label style={{ fontSize:11,color:'#8DA5C0',fontWeight:600,letterSpacing:'0.05em',
                    textTransform:'uppercase',display:'block',marginBottom:7 }}>Age</label>
                  <input type="number" value={age} onChange={e=>setAge(e.target.value)} placeholder="e.g. 35"
                    style={{ width:'100%',padding:'10px 13px',borderRadius:10,
                      background:'rgba(255,255,255,0.04)',border:'1px solid rgba(255,255,255,0.1)',
                      color:'#EEF4FF',fontSize:14,outline:'none',fontFamily:'DM Sans' }}/>
                </div>
                <div>
                  <label style={{ fontSize:11,color:'#8DA5C0',fontWeight:600,letterSpacing:'0.05em',
                    textTransform:'uppercase',display:'block',marginBottom:7 }}>Gender</label>
                  <select value={gender} onChange={e=>setGender(e.target.value)} style={{
                    width:'100%',padding:'10px 13px',borderRadius:10,
                    background:'rgba(10,20,40,0.9)',border:'1px solid rgba(255,255,255,0.1)',
                    color:gender?'#EEF4FF':'#4A6080',fontSize:14,outline:'none',fontFamily:'DM Sans' }}>
                    <option value="">Select...</option>
                    <option>Male</option><option>Female</option><option>Other</option>
                  </select>
                </div>
              </div>
              <div style={{ marginTop:14 }}>
                <label style={{ fontSize:11,color:'#8DA5C0',fontWeight:600,letterSpacing:'0.05em',
                  textTransform:'uppercase',display:'block',marginBottom:7 }}>Symptoms</label>
                <input type="text" value={symptoms} onChange={e=>setSymptoms(e.target.value)}
                  placeholder="e.g. persistent cough, chest pain..."
                  style={{ width:'100%',padding:'10px 13px',borderRadius:10,
                    background:'rgba(255,255,255,0.04)',border:'1px solid rgba(255,255,255,0.1)',
                    color:'#EEF4FF',fontSize:14,outline:'none',fontFamily:'DM Sans' }}/>
              </div>
            </div>

            {error && <div style={{ padding:'12px 16px',borderRadius:12,marginBottom:18,
              background:'rgba(255,51,102,0.08)',border:'1px solid rgba(255,51,102,0.25)',
              color:'#FF6688',fontSize:13 }}>⚠ {error}</div>}

            <button onClick={handleSubmit} disabled={!file} style={{
              width:'100%',padding:'15px',borderRadius:14,border:'none',
              background:file?'linear-gradient(135deg,#00D4FF,#0066FF)':'rgba(255,255,255,0.06)',
              color:file?'#fff':'#4A6080',fontFamily:'Syne',fontWeight:700,fontSize:16,
              cursor:file?'pointer':'not-allowed',
              boxShadow:file?'0 0 32px rgba(0,212,255,0.3)':'none',transition:'all 0.3s' }}>
              {file?'Run AI Diagnosis →':'Upload or capture a file to continue'}
            </button>
            <p style={{ textAlign:'center',color:'#4A6080',fontSize:11,marginTop:14 }}>
              For research & educational use only.</p>
          </>
        )}
      </div>
    </div>
  )
}
