export const COLORS = ['#b49af4', '#85cbb6', '#f0b982', '#83b8e6', '#e899b7', '#d1cb83'];

export class SubjectError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function getSubject(state, id) {
  const subject = state.subjects.find(item => item.id === id);
  if (!subject) throw new SubjectError(404, 'Matéria não encontrada.');
  return subject;
}

export function saveSubject(state, { id, name, color, goal }, newId) {
  const existing = id === undefined ? null : getSubject(state, id);
  const trimmedName = typeof name === 'string' ? name.trim() : '';
  if (!trimmedName || trimmedName.length > 80) {
    throw new SubjectError(400, 'Preencha um nome válido.');
  }
  if (!COLORS.includes(color) || !Number.isInteger(goal) || goal < 1 || goal > 10000) {
    throw new SubjectError(400, 'Cor ou meta da matéria inválida.');
  }
  if (state.subjects.some(item => item.id !== id && item.name.toLocaleLowerCase() === trimmedName.toLocaleLowerCase())) {
    throw new SubjectError(409, 'Você já tem uma matéria com esse nome.');
  }

  const fields = { name: trimmedName, color, goal };
  if (existing) Object.assign(existing, fields);
  else state.subjects.push({ id: newId(), ...fields, archived: false });
}

export function subjectHasRecords(state, id) {
  return state.active?.subjectId === id || [state.sessions, state.notes, state.plans]
    .some(records => records.some(record => record.subjectId === id));
}

export function subjectToDelete(state, id) {
  const subject = getSubject(state, id);
  // Archiving keeps the subject available to historical records. Deletion is for unused subjects.
  if (subjectHasRecords(state, id)) {
    throw new SubjectError(409, 'A matéria tem registros vinculados. Arquive-a para preservar o histórico.');
  }
  return subject;
}

export function deleteSubject(state, id) {
  subjectToDelete(state, id);
  state.subjects = state.subjects.filter(item => item.id !== id);
}
