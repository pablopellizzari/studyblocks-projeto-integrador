import React, { useState } from 'react';
import { Archive, BookOpen, Check, Pencil, Play, Plus, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { subjectHasRecords } from '../shared/subjects.mjs';
import { COLORS, duration, levelInfo, subjectSeconds } from './utils.js';
import { Empty, Field, IconButton, Modal, Progress } from './ui.jsx';

export function SubjectForm({ subject, act, onClose }) {
  const [name, setName] = useState(subject?.name ?? '');
  const [color, setColor] = useState(subject?.color ?? COLORS[0]);
  const [goal, setGoal] = useState(subject?.goal ?? 10);

  async function save(event) {
    event.preventDefault();
    if (await act('subject.save', { id: subject?.id, name, color, goal: Number(goal) })) onClose();
  }

  return (
    <Modal title={subject ? 'Editar matéria' : 'Nova matéria'} onClose={onClose}>
      <form onSubmit={save}>
        <Field label="Nome da matéria">
          <input autoFocus required maxLength={80} value={name} onChange={event => setName(event.target.value)} />
        </Field>
        <Field label="Sua cor">
          <div className="color-options">
            {COLORS.map(option => (
              <button key={option} type="button" className={color === option ? 'selected' : ''}
                style={{ background: option }} aria-label={`Cor ${option}`} aria-pressed={color === option}
                onClick={() => setColor(option)}>
                {color === option && <Check size={16} />}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Meta pessoal (horas)">
          <input required type="number" min={1} max={10000} value={goal} onChange={event => setGoal(event.target.value)} />
        </Field>
        <div className="form-actions">
          <button type="button" className="button secondary" onClick={onClose}>Cancelar</button>
          <button type="submit" className="button primary">
            {subject ? 'Salvar alterações' : 'Criar matéria'}<Plus size={16} />
          </button>
        </div>
      </form>
    </Modal>
  );
}

function SubjectCard({ subject, state, act, onEdit, onStudy }) {
  const { id, name, color, goal, archived } = subject;
  const seconds = subjectSeconds(state, id);
  const level = levelInfo(seconds);
  const blocks = state.sessions.filter(session => session.subjectId === id && session.kind !== 'break').length;
  const linked = subjectHasRecords(state, id);

  return (
    <article className="card subject-card" style={{ '--subject-color': color }}>
      <div className="subject-card-top">
        <span className="subject-emblem"><BookOpen size={24} /></span>
        <div className="row">
          <IconButton icon={Pencil} label={`Editar ${name}`} onClick={() => onEdit(subject)} />
          <IconButton icon={archived ? RotateCcw : Archive} label={archived ? `Restaurar ${name}` : `Arquivar ${name}`}
            onClick={() => act('subject.archive', { id })} />
          <IconButton icon={Trash2} label={`Excluir ${name}`} disabled={linked}
            title={linked ? 'Esta matéria tem registros vinculados e pode ser arquivada.' : `Excluir ${name}`}
            onClick={() => act('subject.delete', { id })} />
        </div>
      </div>
      <span className="eyebrow">Nível {level.level}</span>
      <h2>{name}</h2>
      <div className="xp-label"><span>{level.xp} / {level.next} XP</span><Sparkles size={14} /></div>
      <Progress value={level.percent} color={color} />
      <div className="subject-numbers">
        <div><b>{duration(seconds)}</b><span>tempo dedicado</span></div>
        <div><b>{blocks}</b><span>blocos de estudo</span></div>
      </div>
      <div className="subject-goal"><span>Meta pessoal</span><b>{Math.floor(seconds / 3600)} / {goal}h</b></div>
      <Progress value={seconds / (goal * 3600) * 100} color={color} />
      {!archived && (
        <button className="button secondary full-width" onClick={() => onStudy(subject)}>
          <Play size={15} />Estudar esta matéria
        </button>
      )}
    </article>
  );
}

export function Subjects({ state, act, onAdd, onEdit, onStudy }) {
  const [archived, setArchived] = useState(false);
  const list = state.subjects.filter(subject => Boolean(subject.archived) === archived);
  const activeCount = state.subjects.filter(subject => !subject.archived).length;
  return (
    <>
      <div className="section-toolbar">
        <button className="button primary" onClick={onAdd}><Plus size={16} />Nova matéria</button>
      </div>
      <div className="filter-tabs">
        <button type="button" className={!archived ? 'selected' : ''} onClick={() => setArchived(false)}>
          Em descoberta <span>{activeCount}</span>
        </button>
        <button type="button" className={archived ? 'selected' : ''} onClick={() => setArchived(true)}>
          Arquivadas <span>{state.subjects.length - activeCount}</span>
        </button>
      </div>
      {list.length ? (
        <div className="subject-grid">
          {list.map(subject => <SubjectCard key={subject.id} {...{subject, state, act, onEdit, onStudy}} />)}
        </div>
      ) : (
        <Empty icon={BookOpen} title={archived ? 'Nenhuma matéria arquivada' : 'Nenhuma matéria cadastrada'}
          action={archived ? null : 'Adicionar matéria'} onAction={onAdd} />
      )}
      <div className="info-strip">
        <Sparkles size={17} />
        <p>Cada 30 segundos de estudo ou revisão rendem 1 XP. O primeiro nível pede 120 XP e cada próximo nível pede mais 120.</p>
      </div>
    </>
  );
}
