import React, { useState } from 'react';
import { Modal, Field } from './ui.jsx';

export function SessionEdit({session,act,onClose}) {
  const [note,setNote]=useState(session.note);
  return <Modal title="Uma lembrança deste bloco" onClose={onClose}>
    <form onSubmit={async e=>{
      e.preventDefault();
      if(await act('session.note',{id:session.id,note}))onClose();
    }}>
      <Field label="Anotação da sessão"><textarea autoFocus rows={8} value={note} maxLength={20000} onChange={e=>setNote(e.target.value)}/></Field>
      <div className="form-actions">
        <button type="button" className="button secondary" onClick={onClose}>Cancelar</button>
        <button className="button primary">Salvar anotação</button>
      </div>
    </form>
  </Modal>;
}
