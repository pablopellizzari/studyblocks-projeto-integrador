import React from 'react';
import {
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  Minus,
  NotebookPen,
  PawPrint,
  Pin,
  Plus,
  SlidersHorizontal,
  Timer,
  X,
} from 'lucide-react';
import { IconButton } from '../ui.jsx';
import { levelInfo, subjectSeconds } from '../utils.js';

const navigation = [
  ['focus', 'Meu espaço', Timer],
  ['subjects', 'Matérias', BookOpen],
  ['planner', 'Planejamento', CalendarDays],
  ['notebook', 'Caderno', NotebookPen],
  ['history', 'Minha evolução', ChartNoAxesCombined],
  ['collection', 'Coleção', PawPrint],
];

export function FullLayout({
  brandIcon,
  wrapperClass,
  modeButtons,
  state,
  page,
  subjects,
  overlays,
  onPageChange,
  onSelectSubject,
  onAddSubject,
  onToggleAlwaysOnTop,
  onWindowAction,
  children,
}) {
  const pageLabel = navigation.find(([id]) => id === page)?.[1] ?? 'Personalizar';
  const { alwaysOnTop } = state.settings;
  const unresolvedErrors = state.notes.filter((note) => note.kind === 'error' && !note.resolved).length;

  return (
    <div className={`app-shell mode-view ${wrapperClass}`}>
      <header className="titlebar drag">
        <div className="titlebar-brand">
          <img className="app-brand-icon" src={brandIcon} width="22" height="22" alt="" />
          <span>studyblocks</span>
        </div>
        <div className="titlebar-right">
          {modeButtons}
          <span className="divider" />
          <IconButton
            icon={Pin}
            label={alwaysOnTop ? 'Desativar sempre no topo' : 'Ativar sempre no topo'}
            data-active={alwaysOnTop}
            onClick={onToggleAlwaysOnTop}
          />
          <IconButton icon={Minus} label="Minimizar janela" onClick={() => onWindowAction('minimize')} />
          <IconButton icon={X} label="Fechar e salvar" onClick={() => onWindowAction('close')} />
        </div>
      </header>
      <div className="app-body">
        <aside className="sidebar">
          <nav aria-label="Navegação principal">
            {navigation.map(([id, label, Icon]) => (
              <button key={id} className={`nav-item ${page === id ? 'active' : ''}`} onClick={() => onPageChange(id)}>
                <Icon size={18} />
                {label}
                {id === 'notebook' && unresolvedErrors > 0 ? <small>{unresolvedErrors}</small> : null}
              </button>
            ))}
          </nav>
          <div className="sidebar-divider" />
          <div className="sidebar-subheading">
            <span>SUAS MATÉRIAS</span>
            <IconButton icon={Plus} label="Adicionar matéria" onClick={onAddSubject} />
          </div>
          <div className="sidebar-subjects">
            {subjects.length ? (
              subjects.slice(0, 5).map((subject) => (
                <button key={subject.id} onClick={() => onSelectSubject(subject.id)}>
                  <i style={{ background: subject.color }} />
                  <span>{subject.name}</span>
                  <small>nv. {levelInfo(subjectSeconds(state, subject.id)).level}</small>
                </button>
              ))
            ) : (
              <p>
                Seu próximo interesse
                <br />
                pode começar aqui.
              </p>
            )}
          </div>
          <div className="sidebar-bottom">
            <button className={`nav-item ${page === 'customize' ? 'active' : ''}`} onClick={() => onPageChange('customize')}>
              <SlidersHorizontal size={18} />
              Personalizar
            </button>
          </div>
        </aside>
        <main className="main" aria-label={pageLabel}>
          {children}
        </main>
      </div>
      {overlays}
    </div>
  );
}
