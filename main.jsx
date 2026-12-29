import {createRoot} from 'react-dom/client'
import {useEffect,useState} from 'react'
import Site from './Site.jsx'
import Admin from './Admin.jsx'
import './index.css'
function App(){
  const [hash,set]=useState(location.hash)
  useEffect(()=>{const f=()=>set(location.hash);addEventListener('hashchange',f);return()=>removeEventListener('hashchange',f)},[])
  return hash==='#admin'?<Admin/>:<Site hash={hash}/>
}
createRoot(document.getElementById('root')).render(<App/>)
