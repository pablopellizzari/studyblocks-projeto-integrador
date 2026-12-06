import React, { useId, useState } from 'react';
import {
  BookOpen,
  ChartNoAxesCombined,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Eye,
  EyeOff,
  Filter,
  NotebookPen,
  Sparkles,
  Timer,
  Trash2,
} from 'lucide-react';
import { blockJournal, historySummary } from '../shared/history.mjs';
import { SessionEdit } from './SessionEdit.jsx';
import { Empty, Field, IconButton, Progress } from './ui.jsx';
import { duration, names } from './utils.js';
import './history.css';

export function History({ state, act, say }) {
  return (
    <>
      <HistoryAnalysis state={state} />
      <BlockJournal state={state} act={act} say={say} />
    </>
  );
}

function HistoryAnalysis({ state }) {
  const [subjectId, setSubject] = useState('');
  const [period, setPeriod] = useState('all');
  const [showAnalysis, setShowAnalysis] = useState(true);
  const analysisId = useId();
  const { studies, total, rest, buckets: days, periodLabel } = historySummary(state.sessions, {
    now: state.now,
    period,
    subjectId,
  });
  const max = Math.max(60, ...days.map((day) => day.seconds));
  const dense = days.length > 7;
  const labelEvery = Math.ceil(days.length / 6);
  const stats = [
    [Timer, 'lavender', 'Tempo de estudo', duration(total)],
    [BookOpen, 'mint', 'Blocos registrados', studies.length],
    [Coffee, 'amber', 'Tempo de descanso', duration(rest)],
  ];

  const bySubject = new Map();
  for (const session of studies) {
    bySubject.set(session.subjectId, (bySubject.get(session.subjectId) || 0) + session.seconds);
  }

  return (
    <section className="history-analysis" aria-label="Análise dos blocos">
      <div className="section-toolbar history-analysis-controls">
        <div id={`${analysisId}-filters`} className="row history-analysis-filters" hidden={!showAnalysis}>
          <select
            aria-label="Filtrar análise por matéria"
            value={subjectId}
            onChange={(event) => setSubject(event.target.value)}
          >
            <option value="">Todas as matérias</option>
            {state.subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>
          <select aria-label="Período da análise" value={period} onChange={(event) => setPeriod(event.target.value)}>
            <option value="all">Todo o período</option>
            <option value="7">Últimos 7 dias</option>
            <option value="30">Últimos 30 dias</option>
          </select>
        </div>
        <button
          type="button"
          className="button secondary"
          aria-expanded={showAnalysis}
          aria-controls={`${analysisId}-filters ${analysisId}-stats ${analysisId}-charts`}
          onClick={() => setShowAnalysis((value) => !value)}
        >
          {showAnalysis ? <EyeOff size={16} /> : <Eye size={16} />}{' '}
          {showAnalysis ? 'Ocultar gráficos' : 'Mostrar gráficos'}
        </button>
      </div>
      <div id={`${analysisId}-stats`} className="stats-row history-stats" hidden={!showAnalysis}>
        {stats.map(([Icon, color, label, value]) => (
          <div className="stat-card" key={label}>
            <span className={`stat-icon ${color}`}>
              <Icon size={19} />
            </span>
            <div>
              <span>{label}</span>
              <b>{value}</b>
            </div>
          </div>
        ))}
      </div>
      <div id={`${analysisId}-charts`} className="history-charts" hidden={!showAnalysis}>
        {showAnalysis && (
          <>
            <section className="card chart-card">
              <div className="card-heading">
                <h2>Sua constância</h2>
                <span className="muted">{periodLabel}</span>
              </div>
              <div
                className={`bar-chart ${dense ? 'chart-dense' : ''}`}
                role="img"
                aria-label={days.map((day) => `${day.title}: ${duration(day.seconds)}`).join(', ')}
              >
                {days.map((day, index) => (
                  <div
                    className={`chart-column ${day.current ? 'today' : ''}`}
                    key={day.date}
                    data-date={day.date}
                    data-seconds={day.seconds}
                    title={`${day.title}: ${duration(day.seconds)}`}
                  >
                    <span>{dense ? '' : day.seconds ? duration(day.seconds) : '—'}</span>
                    <div>
                      <i style={{ height: `${Math.max(2, (day.seconds / max) * 100)}%` }} />
                    </div>
                    <label>{!dense || index % labelEvery === 0 ? day.label : ''}</label>
                  </div>
                ))}
              </div>
            </section>
            <section className="card distribution">
              <div className="card-heading">
                <h2>Por matéria</h2>
                <Sparkles size={16} />
              </div>
              {state.subjects.filter((subject) => bySubject.has(subject.id)).map((subject) => {
                const seconds = bySubject.get(subject.id);
                return (
                  <div className="distribution-row" key={subject.id}>
                    <div>
                      <span>
                        <i style={{ background: subject.color }} />
                        {subject.name}
                      </span>
                      <b>{duration(seconds)}</b>
                    </div>
                    <Progress value={total ? (seconds / total) * 100 : 0} color={subject.color} />
                  </div>
                );
              })}
              {!studies.length && <p className="gentle-empty">Seu tempo vai ganhar novas cores por aqui.</p>}
            </section>
          </>
        )}
      </div>
    </section>
  );
}

const initialFilters = {
  subjectId: '',
  kind: '',
  from: '',
  to: '',
  minMinutes: '',
  maxMinutes: '',
  noteStatus: '',
  noteQuery: '',
  order: 'recent',
};

const sessionDate = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

function BlockJournal({ state, act, say }) {
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const { rows, total, pages, index } = blockJournal(state.sessions, filters, page, pageSize);
  const subjects = new Map(state.subjects.map((subject) => [subject.id, subject]));
  const hasFilters = Object.keys(filters).some((key) => filters[key] !== initialFilters[key]);

  function change(patch) {
    setFilters((current) => ({ ...current, ...patch }));
    setPage(0);
  }

  function field(key) {
    return {
      value: filters[key],
      onChange: (event) => change({ [key]: event.target.value }),
    };
  }

  function changeNoteStatus(event) {
    const noteStatus = event.target.value;
    change({ noteStatus, noteQuery: noteStatus === 'without' ? '' : filters.noteQuery });
  }

  function changePageSize(event) {
    setPageSize(Number(event.target.value));
    setPage(0);
  }

  async function remove(id) {
    setDeleting(id);
    try {
      if (await act('session.delete', { id })) say('Bloco excluído. Tempo, XP e nível atualizados.');
    } finally {
      setDeleting(null);
    }
  }

  return (
    <section className="card history-list">
      <div className="card-heading">
        <h2>Seu diário de blocos</h2>
        {hasFilters && (
          <button type="button" className="text-button" onClick={() => change(initialFilters)}>
            Limpar filtros
          </button>
        )}
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <ColumnFilter label="Matéria" applied={Boolean(filters.subjectId)}>
                <Field label="Matéria do diário">
                  <select {...field('subjectId')}>
                    <option value="">Todas as matérias</option>
                    {state.subjects.map((subject) => (
                      <option key={subject.id} value={subject.id}>
                        {subject.name}
                      </option>
                    ))}
                  </select>
                </Field>
              </ColumnFilter>
              <ColumnFilter
                label="Data"
                applied={Boolean(filters.from || filters.to || filters.order !== 'recent')}
                sort={filters.order === 'oldest' ? 'ascending' : 'descending'}
              >
                <Field label="Ordenar por data">
                  <select {...field('order')}>
                    <option value="recent">Mais recentes</option>
                    <option value="oldest">Mais antigos</option>
                  </select>
                </Field>
                <Field label="De">
                  <input type="date" {...field('from')} max={filters.to || undefined} />
                </Field>
                <Field label="Até">
                  <input type="date" {...field('to')} min={filters.from || undefined} />
                </Field>
              </ColumnFilter>
              <ColumnFilter label="Tipo" applied={Boolean(filters.kind)}>
                <Field label="Tipo do bloco">
                  <select {...field('kind')}>
                    <option value="">Todos os tipos</option>
                    {Object.entries(names).map(([kind, label]) => (
                      <option key={kind} value={kind}>
                        {label}
                      </option>
                    ))}
                  </select>
                </Field>
              </ColumnFilter>
              <ColumnFilter label="Tempo" applied={Boolean(filters.minMinutes || filters.maxMinutes)}>
                <Field label="Mínimo (min)">
                  <input type="number" min="0" step="any" max={filters.maxMinutes || undefined} {...field('minMinutes')} />
                </Field>
                <Field label="Máximo (min)">
                  <input type="number" min={filters.minMinutes || '0'} step="any" {...field('maxMinutes')} />
                </Field>
              </ColumnFilter>
              <ColumnFilter label="Anotação" applied={Boolean(filters.noteStatus || filters.noteQuery.trim())}>
                <Field label="Presença de anotação">
                  <select value={filters.noteStatus} onChange={changeNoteStatus}>
                    <option value="">Todas</option>
                    <option value="with">Com anotação</option>
                    <option value="without">Sem anotação</option>
                  </select>
                </Field>
                <Field label="Buscar na anotação">
                  <input type="search" disabled={filters.noteStatus === 'without'} {...field('noteQuery')} />
                </Field>
              </ColumnFilter>
              <th scope="col" className="history-delete-cell">
                Ações
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((session) => {
              const subject = subjects.get(session.subjectId);
              return (
                <tr key={session.id} data-session-id={session.id}>
                  <td>
                    <span className="subject-tag">
                      <i style={{ background: subject?.color }} />
                      {subject?.name}
                    </span>
                  </td>
                  <td className="journal-date">{sessionDate.format(session.startedAt)}</td>
                  <td>
                    <span className={`history-kind kind-${session.kind}`}>{names[session.kind]}</span>
                  </td>
                  <td>
                    {duration(session.seconds)}
                    <small className="exact-seconds">{session.seconds} s efetivos</small>
                  </td>
                  <td>
                    <button className="text-button history-note-button" onClick={() => setEditing(session)}>
                      <NotebookPen size={14} />
                      {session.note?.trim() ? 'Ver anotação' : 'Adicionar'}
                    </button>
                  </td>
                  <td className="history-delete-cell">
                    <IconButton
                      icon={Trash2}
                      label={`Excluir bloco de ${subject?.name}`}
                      disabled={deleting !== null}
                      onClick={() => remove(session.id)}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {total === 0 &&
        (state.sessions.length ? (
          <p className="journal-empty">Nenhum registro encontrado.</p>
        ) : (
          <Empty icon={ChartNoAxesCombined} title="Sua jornada começa no primeiro bloco" />
        ))}
      <div className="journal-footer">
        <label>
          Registros por página{' '}
          <select value={pageSize} onChange={changePageSize}>
            {[20, 40, 60].map((size) => (
              <option key={size}>{size}</option>
            ))}
          </select>
        </label>
        <div className="journal-pagination">
          <span aria-live="polite">{total ? `${index * pageSize + 1}–${index * pageSize + rows.length} de ${total}` : '0 registros'}</span>
          <IconButton icon={ChevronLeft} label="Página anterior" disabled={index === 0} onClick={() => setPage(index - 1)} />
          <IconButton icon={ChevronRight} label="Próxima página" disabled={index + 1 >= pages} onClick={() => setPage(index + 1)} />
        </div>
      </div>
      {editing && <SessionEdit session={editing} act={act} onClose={() => setEditing(null)} />}
    </section>
  );
}

function ColumnFilter({ label, applied, sort, children }) {
  const id = useId();
  return (
    <th scope="col" aria-sort={sort}>
      <button
        type="button"
        className="journal-column-filter"
        data-filtered={applied}
        popoverTarget={id}
        aria-label={`Filtrar por ${label.toLocaleLowerCase('pt-BR')}`}
      >
        {label}
        <Filter size={13} aria-hidden="true" />
      </button>
      <div id={id} popover="auto" className="journal-filter-panel" role="group" aria-label={label}>
        {children}
      </div>
    </th>
  );
}
