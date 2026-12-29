import {useEffect,useState} from 'react'
import {db,day,time,long,addDays} from './lib'
const DAYS=['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi']
const go=id=>document.getElementById(id)?.scrollIntoView({behavior:'smooth'})

export default function Site({hash}){
  const [d,setD]=useState(null),[pick,setPick]=useState(null),[err,setErr]=useState('')
  useEffect(()=>{Promise.all([db.from('salon').select().single(),db.from('services').select().eq('active',true).order('id'),db.from('hours').select().order('opens')])
    .then(([a,b,c])=>a.error?setErr('Chargement impossible. Réessayez plus tard.'):setD({s:a.data,services:b.data,hours:c.data}))},[])
  if(hash.startsWith('#annuler='))return <Cancel id={hash.slice(9)}/>
  if(!d)return <p className="p-8">{err||'Chargement…'}</p>
  const {s,services,hours}=d, photos=(s.gallery||'').split(',').map(x=>x.trim()).filter(Boolean)
  return <main className="mx-auto max-w-xl px-5 pb-32">
    <header className="-mx-5 flex min-h-[80svh] flex-col justify-end gap-4 bg-cover bg-center p-6" style={{backgroundImage:`linear-gradient(transparent,#121212),${s.hero_url?`url("${s.hero_url}")`:'repeating-linear-gradient(135deg,#1d1c1b 0 28px,#171716 28px 56px)'}`}}>
      <h1 className="font-display text-6xl leading-none">{s.name}</h1>
      <p className="text-lg text-white/70">{s.tagline}</p>
      <button className="btn" onClick={()=>go('rdv')}>Réserver un rendez-vous</button>
    </header>
    <p className="mt-8 text-white/70">{s.about}</p>
    <h2>Prestations</h2>
    {services.map(x=><div key={x.id} className="mb-3 rounded-lg bg-card p-4">
      <div className="flex justify-between gap-3"><b>{x.name}</b><span className="text-sand whitespace-nowrap">CHF {x.price}</span></div>
      <p className="text-sm text-white/60">{x.description}</p>
      <div className="mt-3 flex items-center justify-between text-sm"><span>{x.duration} min</span><button className="ghost" onClick={()=>{setPick(x);go('rdv')}}>Réserver</button></div>
    </div>)}
    <div id="rdv"><h2>Réserver</h2><Booking services={services} hours={hours} pick={pick} setPick={setPick}/></div>
    {photos.length>0&&<><h2>Réalisations</h2><div className="grid grid-cols-2 gap-2">{photos.map(u=><img key={u} src={u} alt="Coupe réalisée au salon" loading="lazy" className="aspect-square w-full rounded-md object-cover"/>)}</div></>}
    <h2>Horaires</h2>
    {[1,2,3,4,5,6,0].map(n=><p key={n} className="flex justify-between gap-3 border-b border-white/10 py-2"><span>{DAYS[n]}</span><span className="text-right">{hours.filter(h=>h.dow===n).map(h=>`${h.opens.slice(0,5)}–${h.closes.slice(0,5)}`).join(', ')||'Fermé'}</span></p>)}
    <h2>Contact</h2>
    <p>{s.address}<br/><a href={`tel:${s.phone}`}>{s.phone}</a></p>
    <div className="my-4 grid grid-cols-2 gap-2"><a className="ghost" href={s.instagram} target="_blank">Instagram</a><a className="ghost" href={`https://wa.me/${s.whatsapp}`} target="_blank">WhatsApp</a></div>
    <a href="#admin" className="text-xs text-white/30">Espace coiffeur</a>
    <div className="fixed inset-x-0 bottom-0 bg-ink/90 p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]"><button className="btn mx-auto block w-full max-w-xl" onClick={()=>go('rdv')}>Réserver un rendez-vous</button></div>
  </main>
}

function Booking({services,hours,pick,setPick}){
  const [date,setDate]=useState(''),[slots,setSlots]=useState(null),[slot,setSlot]=useState(''),[msg,setMsg]=useState(''),[done,setDone]=useState(null),[busy,setBusy]=useState(false),[tick,setTick]=useState(0)
  useEffect(()=>{setSlot('');setSlots(null)
    let live=true
    if(pick&&date)db.rpc('get_slots',{p_date:date,p_service:pick.id}).then(({data,error})=>{if(live){setSlots(data||[]);if(error)setMsg('Impossible de charger les créneaux.')}})
    return()=>{live=false}},[pick,date,tick])
  const send=async e=>{e.preventDefault();setBusy(true);setMsg('')
    const f=Object.fromEntries(new FormData(e.target))
    const {data,error}=await db.rpc('book',{p_service:pick.id,p_start:slot,p_first:f.first,p_last:f.last,p_phone:f.phone,p_note:f.note})
    setBusy(false)
    if(error){setMsg(error.message);setTick(tick+1)}else setDone({id:data,start:slot,service:pick,first:f.first})}
  if(done){
    const z=d=>new Date(d).toISOString().replace(/[-:]|\.\d{3}/g,''), end=new Date(+new Date(done.start)+done.service.duration*6e4)
    const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//barber//FR','BEGIN:VEVENT',`UID:${done.id}`,`DTSTAMP:${z(Date.now())}`,`DTSTART:${z(done.start)}`,`DTEND:${z(end)}`,`SUMMARY:${done.service.name}`,'BEGIN:VALARM','TRIGGER:-PT3H','ACTION:DISPLAY','DESCRIPTION:Rendez-vous coiffeur','END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n')
    return <div role="status" className="rounded-lg border border-sand p-5">
      <p className="font-display text-2xl">C’est réservé, {done.first}.</p>
      <p className="my-3">{done.service.name}, {long(done.start)} à {time(done.start)}, CHF {done.service.price}.</p>
      <a className="btn block" download="rendez-vous.ics" href={'data:text/calendar;charset=utf-8,'+encodeURIComponent(ics)}>Ajouter à mon calendrier</a>
      <p className="mt-4 text-sm text-white/60">Gardez ce lien pour annuler :</p><a className="break-all text-sm underline" href={`#annuler=${done.id}`}>{location.origin}/#annuler={done.id}</a>
    </div>}
  const today=day(Date.now())
  return <div className="space-y-4">
    <select className="field" aria-label="Prestation" value={pick?.id||''} onChange={e=>setPick(services.find(x=>x.id==e.target.value))}>
      <option value="" disabled>Choisissez une prestation</option>{services.map(x=><option key={x.id} value={x.id}>{x.name}, {x.duration} min, CHF {x.price}</option>)}</select>
    {pick&&<div className="flex gap-2 overflow-x-auto pb-2">{Array.from({length:45},(_,i)=>addDays(today,i)).filter(k=>hours.some(h=>h.dow===new Date(k+'T12:00Z').getUTCDay())).map(k=><button key={k} onClick={()=>setDate(k)} className={`ghost shrink-0 ${date===k?'!bg-sand !text-ink':''}`}>{new Date(k+'T12:00Z').toLocaleDateString('fr-CH',{weekday:'short',day:'numeric',month:'short'})}</button>)}</div>}
    {slots&&(slots.length?<div className="grid grid-cols-4 gap-2">{slots.map(t=><button key={t} onClick={()=>setSlot(t)} className={`ghost !px-1 ${slot===t?'!bg-sand !text-ink':''}`}>{time(t)}</button>)}</div>:<p>Aucun créneau ce jour-là. Choisissez une autre date.</p>)}
    {slot&&<form onSubmit={send} className="space-y-3">
      <input className="field" name="first" placeholder="Prénom" autoComplete="given-name" required/>
      <input className="field" name="last" placeholder="Nom" autoComplete="family-name" required/>
      <input className="field" name="phone" type="tel" placeholder="Téléphone" autoComplete="tel" required minLength={9}/>
      <textarea className="field" name="note" placeholder="Remarque (facultatif)" maxLength={400}/>
      <button className="btn w-full" disabled={busy}>Confirmer le {long(slot)} à {time(slot)}</button>
    </form>}
    {msg&&<p role="alert" className="text-red-300">{msg}</p>}
  </div>
}

function Cancel({id}){
  const [r,setR]=useState(null)
  return <main className="mx-auto max-w-xl space-y-4 p-6"><h2>Annuler mon rendez-vous</h2>
    {r===null?<button className="btn" onClick={async()=>setR(!!(await db.rpc('cancel_booking',{p_id:id})).data)}>Confirmer l’annulation</button>
    :<p>{r?'Votre rendez-vous est annulé.':'Annulation impossible en ligne (délai dépassé ou déjà annulé). Contactez le salon.'}</p>}
    <a className="block underline" href="#">Retour au site</a></main>
}
