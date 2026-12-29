import {createClient} from '@supabase/supabase-js'
export const db=createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_ANON_KEY)
export const TZ='Europe/Zurich'
export const day=d=>new Date(d).toLocaleDateString('sv-SE',{timeZone:TZ})
export const time=d=>new Date(d).toLocaleTimeString('fr-CH',{timeZone:TZ,hour:'2-digit',minute:'2-digit'})
export const long=d=>new Date(d).toLocaleDateString('fr-CH',{timeZone:TZ,weekday:'long',day:'numeric',month:'long'})
export const addDays=(k,n)=>{const d=new Date(k+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
