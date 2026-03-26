import { useState, useEffect } from 'react'
import axios from 'axios'
import LoginPage   from './components/LoginPage'
import LandingPage from './components/LandingPage'
import AnalyzePage from './components/AnalyzePage'
import ResultPage  from './components/ResultPage'

export default function App() {
  const [page, setPage]     = useState('landing')
  const [result, setResult] = useState(null)
  const [user, setUser]     = useState(null)
  const [authChecked, setAuthChecked] = useState(false)

  useEffect(() => {
    axios.get('/api/auth/me', { withCredentials: true })
      .then(r => setUser(r.data))
      .catch(() => {})
      .finally(() => setAuthChecked(true))
  }, [])

  const goTo = (p, data = null) => {
    if (data) setResult(data)
    setPage(p)
    window.scrollTo(0, 0)
  }

  const handleLogout = async () => {
    await axios.post('/api/auth/logout', {}, { withCredentials: true }).catch(()=>{})
    setUser(null)
    goTo('landing')
  }

  if (!authChecked) {
    return (
      <div style={{ minHeight:'100vh', background:'#050911',
        display:'flex', alignItems:'center', justifyContent:'center' }}>
        <div style={{ width:40, height:40, borderRadius:'50%',
          border:'3px solid transparent', borderTopColor:'#00D4FF',
          animation:'spin 0.8s linear infinite' }}/>
        <style>{`@keyframes spin{from{transform:rotate(0)}to{transform:rotate(360deg)}}`}</style>
      </div>
    )
  }

  return (
    <>
      {page === 'landing'  && <LandingPage user={user} onStart={()=>user?goTo('analyze'):goTo('login')} onLogout={handleLogout}/>}
      {page === 'login'    && <LoginPage onLogin={(u)=>{setUser(u);goTo('analyze')}}/>}
      {page === 'analyze'  && <AnalyzePage user={user} onResult={(d)=>goTo('result',d)} onBack={()=>goTo('landing')}/>}
      {page === 'result'   && <ResultPage result={result} user={user} onNew={()=>goTo('analyze')} onHome={()=>goTo('landing')}/>}
    </>
  )
}
