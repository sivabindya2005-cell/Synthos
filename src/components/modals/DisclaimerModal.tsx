import {useEffect,useRef,useState} from 'react'
import {useClinicianAuth} from '../../context/AuthContext'

export function DisclaimerModal(){
 const {acceptDisclaimer}=useClinicianAuth()
 const ref=useRef<HTMLDialogElement>(null)
 const [accepted,setAccepted]=useState(()=>{try{return sessionStorage.getItem('preview-v09')==='yes'}catch{return false}})
 const [checked,setChecked]=useState(false)
 useEffect(()=>{if(!accepted)ref.current?.showModal()},[accepted])
 return <>
 <aside className="preview-strip">Research preview · Fictional cases only · No clinical use <a href="/privacy" target="_blank" rel="noopener">Privacy</a></aside>
 {!accepted && <dialog ref={ref} className="preview-dialog" aria-labelledby="preview-title" onCancel={e=>e.preventDefault()}>
 <small>SYNTHOS / v0.9</small>
 <h2 id="preview-title">Research preview</h2>
 <p>Explore fictional cases for education. Simulations and drug information have not been independently validated for clinical use.</p>
 <p>Do not diagnose, prescribe, adjust doses or manage care with these results. Never enter real patient details, records or genetic data.</p>
 <p><a href="/privacy" target="_blank" rel="noopener">Read the privacy notice</a>. Continuing does not enroll you in a study.</p>
 <label><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/> I understand and will use fictional cases only.</label>
 <button disabled={!checked} onClick={()=>{
 try{sessionStorage.setItem('preview-v09','yes')}catch{}
 setAccepted(true)
 void acceptDisclaimer().catch(()=>console.warn('Acknowledgement saved for this session only'))
 }}>Continue to Synthos</button>
 </dialog>}
 </>
}
