// Session notes stay with their original block; the notebook reads the same text.
export function notebookEntries(state) {
  const entries=state.notes.map(note=>({...note,source:'notebook',entryKey:`note:${note.id}`}));
  for(const session of [...state.sessions,...(state.active?[state.active]:[])]) {
    if(!session.note.trim())continue;
    entries.push({id:session.id,entryKey:`session:${session.id}`,source:'session',kind:'note',
      text:session.note,subjectId:session.subjectId,createdAt:session.startedAt,
      sessionKind:session.kind,active:session.id===state.active?.id,resolved:false});
  }
  return entries.toSorted((a,b)=>b.createdAt-a.createdAt);
}
