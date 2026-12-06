import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Plus } from 'lucide-react';
import { subjectMenuLayout } from '../shared/widget-layout.mjs';

export function SubjectSelector({subjects,subjectId,active,onChange,onAdd,pending={}}) {
  const [open,setOpen]=useState(false);
  const trigger=useRef(null),menuId=useId();
  if(!subjects.length)return <button className="text-button" onClick={onAdd}><Plus size={13}/>Adicionar matéria</button>;

  const selected=subjects.find(subject=>subject.id===subjectId);
  return <>
    <button ref={trigger} type="button" className="block-subject-select" data-subject-id={subjectId}
      aria-label="Matéria do bloco" aria-haspopup="listbox" aria-expanded={open&&!active} aria-controls={open&&!active?menuId:undefined}
      disabled={!!active} title={active?'Encerre o bloco para trocar de matéria.':selected?.name}
      onClick={()=>setOpen(true)} onKeyDown={event=>{
        if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();setOpen(true);}
      }}>
      <span className="subject-select-name">{selected?.name}</span><ChevronDown size={16} aria-hidden="true"/>
    </button>
    {open&&!active&&<SubjectMenu id={menuId} trigger={trigger} subjects={subjects} subjectId={subjectId} pending={pending}
      onClose={()=>setOpen(false)} onSelect={id=>{onChange(id);setOpen(false);}}/>}
  </>;
}

function SubjectMenu({id,trigger,subjects,subjectId,pending,onClose,onSelect}) {
  const popup=useRef(null);
  useLayoutEffect(()=>{
    const dialog=popup.current,anchor=trigger.current.getBoundingClientRect();
    const view=trigger.current.closest('.mode-view');
    const bounds={x:0,y:0,width:window.innerWidth,height:window.innerHeight};
    const windowAction=window.studyblocks?.window;
    dialog.style.width=`${anchor.width}px`;
    dialog.style.left=`${anchor.left}px`;
    dialog.showModal();
    const request={top:Math.max(0,anchor.top),bottom:Math.min(bounds.height,anchor.bottom),height:dialog.scrollHeight+2};
    const fallback=()=>subjectMenuLayout(bounds,bounds,request);
    let closed=false;

    async function position(){
      let layout;
      try{layout=(await windowAction?.('subject-menu.open',request))??fallback();}
      catch{layout=fallback();}
      if(closed)return;
      view.style.setProperty('--menu-view-height',`${layout.viewHeight}px`);
      view.style.setProperty('--menu-view-top',`${layout.viewTop}px`);
      dialog.style.top=`${layout.top}px`;
      dialog.style.maxHeight=`${layout.height}px`;
      dialog.dataset.ready='true';
      const selected=dialog.querySelector('[aria-selected="true"]')??dialog.querySelector('button');
      selected?.focus({preventScroll:true});
      selected?.scrollIntoView({block:'nearest'});
    }
    position();
    window.addEventListener('blur',onClose);
    return()=>{
      closed=true;
      dialog.close();
      view.style.removeProperty('--menu-view-height');
      view.style.removeProperty('--menu-view-top');
      window.removeEventListener('blur',onClose);
      Promise.resolve(windowAction?.('subject-menu.close')).catch(()=>{});
    };
  },[]);

  function navigate(event){
    if(!['ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
    event.preventDefault();
    const options=Array.from(popup.current.querySelectorAll('[role="option"]'));
    const index=options.indexOf(document.activeElement);
    const next=event.key==='Home'?0:event.key==='End'?options.length-1:
      (index+(event.key==='ArrowDown'?1:-1)+options.length)%options.length;
    options[next]?.focus();
  }

  return <dialog ref={popup} className="subject-menu" aria-label="Escolher matéria" onCancel={event=>{
    event.preventDefault();onClose();
  }} onClick={event=>{if(event.target===event.currentTarget)onClose();}}>
    <div id={id} role="listbox" aria-label="Matérias" onKeyDown={navigate}>
      {subjects.map(subject=><button type="button" role="option" tabIndex={-1} key={subject.id} aria-selected={subject.id===subjectId}
        data-subject-id={subject.id} className={Object.hasOwn(pending,subject.id)?'weekly-pending':undefined}
        onClick={()=>onSelect(subject.id)} title={subject.name}>
        <i style={{background:subject.color}} aria-hidden="true"/><span>{subject.name}</span>
        {subject.id===subjectId&&<Check size={14} aria-hidden="true"/>}
      </button>)}
    </div>
  </dialog>;
}
