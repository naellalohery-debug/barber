import {useCallback,useEffect,useState} from 'react'
import {db,day,time,long,addDays} from './lib'
const local=v=>v?new Date(v).toLocaleString('sv-SE').replace(' ','T').slice(0,16):''
const fail=e=>e&&alert(e.code==='23P01'?'Ce créneau chevauche un autre rendez-vous.':e.message)

export default function Admin(){
  const [user,setUser]=useState(null),[ok,setOk]=useState(null),[tab,setTab]=useState('Jour')
  useEffect(()=>{db.auth.getSession().then(r=>setUser(r.data.session?.user));const {data}=db.auth.onAuthStateChange((_,s)=>setUser(s?.user));return()=>data.subscription.unsubscribe()},[])
  useEffect(()=>{if(user)db.rpc('is_admin').then(r=>setOk(r.data))},[user])
  if(!user)return <form className="mx-auto max-w-sm space-y-3 p-6" onSubmit={async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));fail((await db.auth.signInWithPassword(f)).error)}}>
    <h2>Espace coiffeur</h2><input className="field" name="email" type="email" placeholder="E-mail" required/><input className="field" name="password" type="password" placeholder="Mot de passe" required/><button className="btn w-full">Se connecter</button><a href="#" className="block underline">Retour au site</a></form>
  return <main className="mx-auto max-w-xl px-4 py-5">
    <nav className="grid grid-cols-4 gap-2 text-sm">{['Jour','Semaine','Réglages'].map(t=><button key={t} onClick={()=>setTab(t)} className={`ghost !px-1 ${tab===t?'!bg-sand !text-ink':''}`}>{t}</button>)}<button className="ghost !px-1" onClick={()=>db.auth.signOut()}>Quitter</button></nav>
    {ok===false?<p className="mt-6">Ce compte n’est pas administrateur.</p>:ok&&(tab==='Réglages'?<Settings/>:<Agenda week={tab==='Semaine'}/>)}
  </main>
}

function Agenda({week}){
  const today=day(Date.now())
  const [date,setDate]=useState(today),[list,setList]=useState([]),[services,setServices]=useState([]),[free,setFree]=useState([])
  const load=useCallback(async()=>{
    const [a,s]=await Promise.all([db.from('appointments').select('*,services(name)').gte('starts_at',addDays(date<today?date:today,-7)).order('starts_at').limit(1000),db.from('services').select().order('id')])
    fail(a.error);setList(a.data||[]);setServices(s.data||[])
    const first=s.data?.find(x=>x.active)
    setFree(first?(await db.rpc('get_slots',{p_date:date,p_service:first.id})).data||[]:[])
  },[date])
  useEffect(()=>{load()},[load])
  const set=async(id,v)=>{fail((await db.from('appointments').update(v).eq('id',id)).error);load()}
  const add=async e=>{e.preventDefault();const form=e.target,f=Object.fromEntries(new FormData(form));f.starts_at=new Date(f.starts_at).toISOString();const {error}=await db.from('appointments').insert(f);fail(error);if(!error){form.reset();load()}}
  const active=list.filter(a=>a.status!=='cancelled')
  const monday=addDays(today,-((new Date(today+'T12:00Z').getUTCDay()+6)%7))
  const wk=active.filter(a=>day(a.starts_at)>=monday&&day(a.starts_at)<addDays(monday,7))
  const next=active.find(a=>new Date(a.starts_at)>new Date())
  const Card=a=><details key={a.id} className={`mb-2 rounded-lg bg-card p-3 ${a.status==='cancelled'?'opacity-40 line-through':''}`}>
    <summary><b className="text-sand">{time(a.starts_at)}–{time(a.ends_at)}</b> {a.first_name} {a.last_name}, {a.services?.name}{a.status==='present'?' (présent)':a.status==='absent'?' (absent)':''}</summary>
    <p className="my-2"><a className="underline" href={`tel:${a.phone}`}>{a.phone}</a>, CHF {a.price}<br/>{a.note}</p>
    <div className="grid grid-cols-3 gap-2 text-sm">{[['present','Présent'],['absent','Absent'],['cancelled','Annuler']].map(([v,l])=><button key={v} className="ghost" onClick={()=>(v!=='cancelled'||confirm('Annuler ce rendez-vous ?'))&&set(a.id,{status:v})}>{l}</button>)}</div>
    <form className="mt-2 space-y-2" onSubmit={e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));set(a.id,{service_id:f.service_id,starts_at:new Date(f.starts_at).toISOString()})}}>
      <input className="field" name="starts_at" type="datetime-local" defaultValue={local(a.starts_at)} required/>
      <select className="field" name="service_id" defaultValue={a.service_id}>{services.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select>
      <button className="ghost w-full">Enregistrer la modification</button></form>
  </details>
  return <>
    <div className="my-4 grid grid-cols-3 gap-2 text-center text-sm">{[[active.filter(a=>day(a.starts_at)===today).length,'aujourd’hui'],[wk.length,'cette semaine'],['CHF '+wk.filter(a=>a.status!=='absent').reduce((n,a)=>n+Number(a.price),0),'estimés (semaine)']].map(([v,l])=><div key={l} className="rounded-lg bg-card p-3"><b className="block text-xl">{v}</b>{l}</div>)}</div>
    {next&&<p className="mb-3 text-sm">Prochain : {next.first_name}, {long(next.starts_at)} à {time(next.starts_at)}</p>}
    <input className="field" type="date" aria-label="Date" value={date} onChange={e=>e.target.value&&setDate(e.target.value)}/>
    {Array.from({length:week?7:1},(_,i)=>addDays(date,i)).map(k=>{const items=list.filter(a=>day(a.starts_at)===k);return <section key={k}><h3 className="mt-4 mb-2 font-semibold">{long(k+'T12:00Z')}</h3>{items.length?items.map(Card):<p className="text-white/50">Aucun rendez-vous.</p>}</section>})}
    {!week&&<p className="mt-3 text-sm text-white/60">Libre : {free.map(time).join(', ')||'aucun créneau'}</p>}
    <h2>Ajouter un rendez-vous</h2>
    <form onSubmit={add} className="space-y-2">
      <select className="field" name="service_id" required>{services.filter(s=>s.active).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select>
      <input className="field" type="datetime-local" name="starts_at" required/>
      <input className="field" name="first_name" placeholder="Prénom" required/><input className="field" name="last_name" placeholder="Nom" required/><input className="field" name="phone" type="tel" placeholder="Téléphone" required/>
      <button className="btn w-full">Ajouter</button></form>
  </>
}

const SECTIONS=[
  ['services','Prestations et tarifs',{name:'Nom',description:'Description',price:'Prix CHF',duration:'Durée (min)',active:'Visible'}],
  ['hours','Horaires (0 = dimanche, 1 = lundi…)',{dow:'Jour',opens:'Début',closes:'Fin'}],
  ['time_off','Congés et indisponibilités',{starts_at:'Du',ends_at:'Au',reason:'Motif'}],
  ['salon','Informations du salon',{name:'Nom',tagline:'Accroche',about:'Présentation',address:'Adresse',phone:'Téléphone',instagram:'Lien Instagram',whatsapp:'WhatsApp (41…)',hero_url:'Grande image (URL)',gallery:'Photos (URL séparées par des virgules)',cancel_hours:'Délai d’annulation (h)'}]]
const Settings=()=>SECTIONS.map(([t,title,fields])=><Rows key={t} table={t} title={title} fields={fields}/>)

function Rows({table,title,fields}){
  const [rows,setRows]=useState([])
  const load=()=>db.from(table).select().order('id').then(r=>setRows(r.data||[]))
  useEffect(()=>{load()},[])
  const run=async q=>{fail((await q).error);load()}
  const input=(r,k,l)=>{
    const type=k.endsWith('_at')?'datetime-local':['opens','closes'].includes(k)?'time':['price','duration','dow','cancel_hours'].includes(k)?'number':k==='active'?'checkbox':'text'
    const save=v=>run(db.from(table).update({[k]:v}).eq('id',r.id))
    return <label key={k} className="block text-sm text-white/60">{l}{type==='checkbox'
      ?<input type="checkbox" className="ml-3 size-5" checked={r[k]} onChange={e=>save(e.target.checked)}/>
      :<input className="field text-white" type={type} defaultValue={type==='datetime-local'?local(r[k]):r[k]??''} onBlur={e=>{const v=e.target.value;if(v!==e.target.defaultValue)save(type==='datetime-local'?new Date(v).toISOString():v)}}/>}</label>}
  return <section><h2>{title}</h2>
    {rows.map(r=><div key={r.id} className="mb-3 space-y-2 rounded-lg bg-card p-3">{Object.entries(fields).map(([k,l])=>input(r,k,l))}
      {(table==='hours'||table==='time_off')&&<button className="ghost" onClick={()=>run(db.from(table).delete().eq('id',r.id))}>Supprimer</button>}</div>)}
    {table!=='salon'&&<button className="ghost w-full" onClick={()=>run(db.from(table).insert({}).select())}>Ajouter</button>}
  </section>
}
