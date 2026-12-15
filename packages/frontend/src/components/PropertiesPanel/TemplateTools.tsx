import {useState} from 'react'
import type {Panel,AnyElement} from '@cwp/shared'
import {useAppStore} from '../../store/useAppStore'
import {downloadTemplate,importTemplate} from '../../utils/widgetTemplates'
export function TemplateTools({panel,selected}:{panel:Panel;selected:AnyElement[]}){
 const [error,setError]=useState('')
 const add=useAppStore(s=>s.addElement)
 return <section style={{display:'grid',gap:5,borderTop:'1px solid #45566a',paddingTop:8}}>
 <strong>Reusable templates</strong><button disabled={!selected.length} onClick={()=>downloadTemplate(selected,'widgets')}>Export selected widgets</button><button disabled={!panel.elements.length} onClick={()=>downloadTemplate(panel.elements,panel.name)}>Export control surface</button>
 <label>Import template<input type="file" accept=".json" onChange={async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;try{const elements=importTemplate(await file.text(),20,20);for(const el of elements)add(panel.id,el);setError('')}catch(err){setError(String(err))}}}/></label>{error&&<small role="alert">{error}</small>}
 </section>
}
