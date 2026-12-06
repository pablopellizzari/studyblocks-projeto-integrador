import React, { useState } from 'react';
import { Plus, Pencil, Trash2, Check, NotebookPen, CircleAlert, Search, RotateCcw } from 'lucide-react';
import { Empty, Modal, Field, IconButton } from './ui.jsx';
import { SessionEdit } from './SessionEdit.jsx';
import { notebookEntries } from '../shared/notebook.mjs';
import { names } from './utils.js';
import './notebook.css';

export function Notebook({state,act,onAddSubject}) {
  const [tab,setTab]=useState('note'),[filter,setFilter]=useState(''),[search,setSearch]=useState(''),[form,setForm]=useState(null),[remove,setRemove]=useState(null);
  const term=search.toLocaleLowerCase();
  const list=notebookEntries(state).filter(n=>n.kind===tab&&(!filter||n.subjectId===filter)&&n.text.toLocaleLowerCase().includes(term));
  const create=()=>state.subjects.some(s=>!s.archived)?setForm({kind:tab}):onAddSubject();
  async function deleteNote() {
    const action=remove.source==='session'?'session.note':'note.delete';
    if(await act(action,{id:remove.id,...(remove.source==='session'?{note:''}:{})}))setRemove(null);
  }
  return <>
    <div className="section-toolbar">
      <button className="button primary" onClick={create}><Plus size={16}/>{tab==='error'?'Registrar erro':'Nova anotação'}</button>
    </div>
    <div className="filter-tabs">
      <button className={tab==='note'?'selected':''} onClick={()=>setTab('note')}><NotebookPen size={15}/>Anotações</button>
      <button className={tab==='error'?'selected':''} onClick={()=>setTab('error')}><CircleAlert size={15}/>Caderno de erros</button>
    </div>
    <div className="list-filters">
      <div className="search-field"><Search size={16}/><input aria-label="Buscar no caderno" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Encontrar uma ideia…"/></div>
      <select aria-label="Filtrar caderno por matéria" value={filter} onChange={e=>setFilter(e.target.value)}>
        <option value="">Todas as matérias</option>
        {state.subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
    </div>
    {list.length?<div className="notes-grid">{list.map(n=>{
      const subject=state.subjects.find(s=>s.id===n.subjectId);
      return <article className={`card note-card ${n.resolved?'resolved':''}`} key={n.entryKey} data-note-key={n.entryKey}>
        <div className="card-heading">
          <span className="subject-tag" style={{color:subject?.color}}><i style={{background:subject?.color}}/>{subject?.name}</span>
          <div className="row">
            <IconButton icon={Pencil} label="Editar anotação" onClick={()=>setForm(n)}/>
            <IconButton icon={Trash2} label="Excluir anotação" onClick={()=>setRemove(n)}/>
          </div>
        </div>
        <p>{n.text}</p>
        <div className="note-card-footer">
          <span className="note-origin">
            {n.source==='session'?<small>{n.active?'Bloco em andamento':`${names[n.sessionKind]} · anotação do bloco`}</small>:null}
            {new Intl.DateTimeFormat('pt-BR',{day:'numeric',month:'short'}).format(n.createdAt)}
          </span>
          {n.kind==='error'?<button className={`text-button ${n.resolved?'success':''}`} onClick={()=>act('note.resolve',{id:n.id})}>
            {n.resolved?<Check size={14}/>:<RotateCcw size={14}/>} {n.resolved?'Aprendido':'Marcar como aprendido'}
          </button>:null}
        </div>
      </article>;
    })}</div>:<Empty icon={tab==='error'?CircleAlert:NotebookPen} title={search?'Nenhuma ideia com esse termo':tab==='error'?'Errar também é aprender':'Abra espaço para suas ideias'} action={search?null:tab==='error'?'Registrar meu primeiro erro':'Criar uma anotação'} onAction={create}>
      {tab==='error'?'Registre a dúvida, explique a solução e volte aqui para revisar.':'Suas anotações ficam organizadas por matéria, sempre por perto.'}
    </Empty>}
    {form?.source==='session'?<SessionEdit session={{id:form.id,note:form.text}} act={act} onClose={()=>setForm(null)}/>:form?<NoteForm note={form} subjects={state.subjects.filter(s=>!s.archived||s.id===form.subjectId)} act={act} onClose={()=>setForm(null)}/>:null}
    {remove?<Modal title="Excluir esta anotação?" onClose={()=>setRemove(null)}>
      <p className="form-intro">{remove.source==='session'?'O texto será removido do caderno e da anotação do bloco. O bloco, seu tempo e XP serão preservados.':'O texto será removido do seu caderno. As sessões de estudo serão preservadas.'}</p>
      <div className="form-actions">
        <button className="button secondary" onClick={()=>setRemove(null)}>Cancelar</button>
        <button className="button danger" onClick={deleteNote}>Excluir anotação</button>
      </div>
    </Modal>:null}
  </>;
}

function NoteForm({note,subjects,act,onClose}) {
  const [text,setText]=useState(note.text||''),[subjectId,setSubjectId]=useState(note.subjectId||subjects[0]?.id);
  return <Modal title={note.kind==='error'?'Uma chance de aprender':'Guarde uma descoberta'} onClose={onClose}>
    <form onSubmit={async e=>{e.preventDefault();if(await act('note.save',{id:note.id,kind:note.kind,subjectId,text}))onClose();}}>
      <Field label="Matéria"><select value={subjectId} onChange={e=>setSubjectId(e.target.value)}>{subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
      <Field label={note.kind==='error'?'O que errei e como resolver':'Sua anotação'}>
        <textarea autoFocus rows={8} value={text} onChange={e=>setText(e.target.value)} maxLength={20000} placeholder={note.kind==='error'?'Qual era a questão? Onde estava a dúvida? Como chegar à resposta?':'O que você quer lembrar depois?'} required/>
      </Field>
      <div className="form-actions">
        <button className="button secondary" type="button" onClick={onClose}>Cancelar</button>
        <button className="button primary">Salvar no caderno</button>
      </div>
    </form>
  </Modal>;
}
