import React, { useState } from 'react';
import {
  Plus,
  BookOpen,
  Pencil,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Check,
  Download,
  Upload,
  FolderOpen,
  Palette,
  Keyboard,
  ShieldCheck,
  FileCode,
  Settings2,
  Repeat,
} from 'lucide-react';
import { Empty, Modal, Field, IconButton } from './ui.jsx';
import { addDays, weekStart, PLAN_TOPIC_MAX } from '../shared/planning.mjs';
import { duration, localDate } from './utils.js';

export function Planner({ state, act, onAddSubject }) {
  const today = localDate(state.now);
  const [selectedDate, setDate] = useState(null);
  const [form, setForm] = useState(null);
  const [savingRoutine, setSavingRoutine] = useState(false);
  const date = selectedDate ?? today;
  const subjects = state.subjects.filter((subject) => !subject.archived);
  const plans = state.plans.filter((plan) => plan.date === date);
  const plannedDays = new Set(state.plans.map((plan) => plan.date));
  const center = new Date(date + 'T12:00:00');
  const monday = weekStart(date);
  const repeat = Boolean(state.routine);

  function openForm() {
    if (subjects.length) setForm({});
    else onAddSubject();
  }

  async function toggleRoutine() {
    setSavingRoutine(true);
    try {
      await act('plan.repeat', { enabled: !repeat });
    } finally {
      setSavingRoutine(false);
    }
  }

  return (
    <>
      <div className="section-toolbar planner-actions">
        <button
          type="button"
          className={`button ${repeat ? 'primary' : 'secondary'}`}
          aria-pressed={repeat}
          disabled={savingRoutine}
          onClick={toggleRoutine}
        >
          <Repeat size={16} />
          Repetir rotina semanal
        </button>
        <button className="button primary" onClick={openForm}>
          <Plus size={16} />
          Planejar bloco
        </button>
      </div>
      <section className="card calendar-card">
        <div className="card-heading">
          <h2>{new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(center)}</h2>
          <div className="row">
            <button className="text-button" onClick={() => setDate(null)}>
              Hoje
            </button>
            <IconButton icon={ChevronLeft} label="Dia anterior" onClick={() => setDate(addDays(date, -1))} />
            <IconButton icon={ChevronRight} label="Próximo dia" onClick={() => setDate(addDays(date, 1))} />
            <input
              aria-label="Escolher data do planejamento"
              type="date"
              value={date}
              onChange={(event) => {
                if (event.target.value) setDate(event.target.value);
              }}
            />
          </div>
        </div>
        <div className="week-strip">
          {Array.from({ length: 7 }, (_, index) => {
            const day = addDays(monday, index);
            const entryDate = new Date(day + 'T12:00:00');
            return (
              <button
                className={`${day === date ? 'selected' : ''} ${day === today ? 'is-today' : ''}`}
                key={day}
                onClick={() => setDate(day)}
              >
                <span>{new Intl.DateTimeFormat('pt-BR', { weekday: 'short' }).format(entryDate).replace('.', '')}</span>
                <b>{entryDate.getDate()}</b>
                <i className={plannedDays.has(day) ? 'has-plans' : ''} />
              </button>
            );
          })}
        </div>
      </section>
      <section className="card planner-list">
        <div className="card-heading">
          <h2>{date === today ? 'Hoje' : new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long' }).format(center)}</h2>
          <span className="muted">
            {plans.filter((plan) => plan.done).length} de {plans.length} concluídos
          </span>
        </div>
        {plans.length ? (
          plans.map((plan) => {
            const subject = state.subjects.find((subject) => subject.id === plan.subjectId);
            const studyMinutes = state.settings.studyMinutes;
            const label = plan.automaticDone ? 'Plano cumprido automaticamente' : plan.done ? 'Reabrir plano' : 'Concluir plano';

            return (
              <div className={`planner-item ${plan.done ? 'done' : ''}`} key={plan.id} data-plan-id={plan.id}>
                <button
                  className="checkbox"
                  aria-label={label}
                  aria-pressed={plan.done}
                  disabled={plan.automaticDone}
                  onClick={() => act('plan.toggle', { id: plan.id })}
                >
                  {plan.done ? <Check size={14} /> : null}
                </button>
                <span className="subject-emblem" style={{ color: subject?.color, background: subject?.color + '15' }}>
                  <BookOpen size={20} />
                </span>
                <div className="planner-item-details">
                  <h3>{subject?.name}</h3>
                  {plan.topic ? <p className="plan-topic">{plan.topic}</p> : null}
                  <span>
                    {plan.blocks} {plan.blocks === 1 ? 'bloco' : 'blocos'} de {studyMinutes} min · {duration(plan.blocks * studyMinutes * 60)}
                  </span>
                  <small className={`plan-progress ${plan.automaticDone ? 'automatic' : ''}`}>
                    {plan.completedBlocks} / {plan.blocks} cumpridos
                    {plan.automaticDone ? ' · Feito automaticamente' : plan.manualDone ? ' · Marcado por você' : ''}
                  </small>
                </div>
                <div className="row planner-item-actions">
                  <IconButton
                    icon={Pencil}
                    label={`Editar plano de ${subject?.name}`}
                    onClick={() => setForm({ plan })}
                  />
                  <IconButton
                    icon={Trash2}
                    label={`Remover plano de ${subject?.name}`}
                    onClick={() => act('plan.delete', { id: plan.id })}
                  />
                </div>
              </div>
            );
          })
        ) : (
          <Empty
            icon={CalendarDays}
            title="Uma página em branco para o seu dia"
            action="Adicionar um plano"
            onAction={openForm}
          >
            Escolha uma matéria e quantos blocos quer dedicar a ela. Ao atingir a meta dos blocos, o plano é marcado automaticamente.
          </Empty>
        )}
        <p className="planning-hint">
          Ao atingir a meta de estudo ou revisão, o bloco conta para a mesma matéria na semana em que foi iniciado (segunda a domingo).
          O dia planejado tem prioridade; os blocos restantes completam os planos pendentes mais antigos da semana. Descansos não contam.
          Descartar ou excluir um bloco recalcula o progresso.
        </p>
      </section>
      {form ? (
        <PlanForm
          subjects={state.subjects.filter((subject) => !subject.archived || subject.id === form.plan?.subjectId)}
          date={date}
          plan={form.plan}
          act={act}
          onClose={() => setForm(null)}
          onSaved={(day) => {
            setDate(day === today ? null : day);
            setForm(null);
          }}
        />
      ) : null}
    </>
  );
}

function PlanForm({ subjects, date, plan, act, onClose, onSaved }) {
  const [subjectId, setSubjectId] = useState(plan?.subjectId ?? subjects[0]?.id);
  const [blocks, setBlocks] = useState(plan?.blocks ?? 1);
  const [day, setDay] = useState(plan?.date ?? date);
  const [topic, setTopic] = useState(plan?.topic ?? '');
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const saved = await act('plan.save', { id: plan?.id, subjectId, date: day, blocks: Number(blocks), topic });
      if (saved) onSaved(day);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title={plan ? 'Editar plano' : 'Um passo para o seu dia'} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Matéria">
          <select value={subjectId} onChange={(event) => setSubjectId(event.target.value)}>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Assunto">
          <input type="text" value={topic} onChange={(event) => setTopic(event.target.value)} maxLength={PLAN_TOPIC_MAX} />
        </Field>
        <div className="form-grid">
          <Field label="Data">
            <input type="date" value={day} onChange={(event) => setDay(event.target.value)} required />
          </Field>
          <Field label="Quantidade de blocos">
            <input type="number" min="1" max="24" value={blocks} onChange={(event) => setBlocks(event.target.value)} required />
          </Field>
        </div>
        <div className="form-actions">
          <button className="button secondary" type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="button primary" type="submit" disabled={saving}>
            {plan ? 'Salvar alterações' : 'Adicionar ao dia'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function Customize({ state, act, say }) {
  const [changes, setChanges] = useState({});
  const [saving, setSaving] = useState(false);
  const draft = { ...state.settings, ...changes };
  const patch = Object.fromEntries(Object.entries(changes).filter(([key, value]) => value !== state.settings[key]));
  const dirty = Object.keys(patch).length > 0;

  function set(key, value) {
    setChanges((current) => {
      const next = { ...current };
      if (value === state.settings[key]) delete next[key];
      else next[key] = value;
      return next;
    });
  }

  async function backup(action) {
    const result = await window.studyblocks.backup(action);
    if (result.error) say(result.error);
    else if (result.message) say(result.message);
  }

  async function openApiDocs() {
    try {
      await window.studyblocks.window('api-docs');
    } catch (error) {
      say(error.message);
    }
  }

  async function save(event) {
    event.preventDefault();
    if (saving || !dirty) return;

    setSaving(true);
    try {
      if (await act('settings.save', patch)) {
        setChanges((current) =>
          Object.fromEntries(Object.entries(current).filter(([key, value]) => !Object.hasOwn(patch, key) || value !== patch[key])),
        );
        say('Configurações salvas.');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="customize-form" onSubmit={save}>
      <div className="customize-grid">
        <div className="customize-options">
          <section className="card settings-card">
            <div className="card-heading">
              <h2>
                <Palette size={18} />
                Seu ambiente
              </h2>
            </div>
            <div className="form-grid">
              <Field label="Tema">
                <select value={draft.theme} onChange={(event) => set('theme', event.target.value)}>
                  <option value="dark">Noite tranquila</option>
                  <option value="light">Manhã suave</option>
                </select>
              </Field>
              <Field label="Cor de destaque">
                <select value={draft.accent} onChange={(event) => set('accent', event.target.value)}>
                  <option value="violet">Lavanda</option>
                  <option value="mint">Menta</option>
                  <option value="amber">Âmbar</option>
                </select>
              </Field>
            </div>
            <Toggle
              label="Sempre acima das outras janelas"
              value={draft.alwaysOnTop}
              onChange={(value) => set('alwaysOnTop', value)}
            />
            <Toggle
              label="Mostrar balão na visualização mínima com o pet visível"
              value={draft.showPetBubble}
              onChange={(value) => set('showPetBubble', value)}
            />
            <Toggle
              label="Destacar em vermelho matérias pendentes da semana"
              value={draft.highlightPendingSubjects}
              onChange={(value) => set('highlightPendingSubjects', value)}
            />
            <Toggle
              label="Reduzir animações"
              value={draft.reducedMotion}
              onChange={(value) => set('reducedMotion', value)}
            />
          </section>
          <section className="card settings-card">
            <div className="card-heading">
              <h2>
                <Settings2 size={18} />
                Seu ritmo
              </h2>
            </div>
            <Field label="Exibição do relógio" hint="A barra diminui com o tempo e vale para as três visualizações.">
              <select value={draft.timerDisplay} onChange={(event) => set('timerDisplay', event.target.value)}>
                <option value="numbers">Números</option>
                <option value="bar">Apenas indicador</option>
              </select>
            </Field>
            <div className="form-grid three">
              <Field label="Foco (min)">
                <input
                  type="number"
                  min="1"
                  max="240"
                  value={draft.studyMinutes}
                  onChange={(event) => set('studyMinutes', Number(event.target.value))}
                  required
                />
              </Field>
              <Field label="Descanso (min)">
                <input
                  type="number"
                  min="1"
                  max="240"
                  value={draft.breakMinutes}
                  onChange={(event) => set('breakMinutes', Number(event.target.value))}
                  required
                />
              </Field>
              <Field label="Erros (min)">
                <input
                  type="number"
                  min="1"
                  max="240"
                  value={draft.reviewMinutes}
                  onChange={(event) => set('reviewMinutes', Number(event.target.value))}
                  required
                />
              </Field>
            </div>
            <Field label="Meta diária de estudo (minutos)">
              <input
                type="number"
                min="10"
                max="1440"
                value={draft.dailyGoal}
                onChange={(event) => set('dailyGoal', Number(event.target.value))}
                required
              />
            </Field>
            <Toggle
              label="Iniciar descanso ao encerrar um estudo"
              value={draft.autoBreak}
              onChange={(value) => set('autoBreak', value)}
            />
            <p className="field-description">
              Ao atingir a meta, o pet avisa e o timer continua. Você decide quando encerrar. Mudanças de duração valem para o próximo bloco.
            </p>
            <Toggle label="Som ao atingir a meta" value={draft.sound} onChange={(value) => set('sound', value)} />
            <Field label={`Volume · ${draft.volume}%`}>
              <input
                aria-label="Volume do aviso"
                type="range"
                min="0"
                max="100"
                value={draft.volume}
                onChange={(event) => set('volume', Number(event.target.value))}
              />
            </Field>
          </section>
        </div>
        <div className="customize-preview">
          <section className="card settings-card">
            <div className="card-heading">
              <h2>
                <FileCode size={18} />
                API de matérias
              </h2>
            </div>
            <button className="button secondary" type="button" onClick={openApiDocs}>
              Abrir Swagger
            </button>
          </section>
          <section className="card settings-card shortcuts">
            <div className="card-heading">
              <h2>
                <Keyboard size={18} />
                Sempre por perto
              </h2>
            </div>
            <p>
              <span>Pausar / retomar</span>
              <kbd>Ctrl Shift Espaço</kbd>
            </p>
            <p>
              <span>Alternar visualização</span>
              <kbd>Ctrl Shift M</kbd>
            </p>
            <small>
              Os atalhos funcionam com o aplicativo aberto, mesmo em outra janela. Se outro programa usar a mesma combinação, use os controles do widget.
            </small>
          </section>
          <section className="card settings-card">
            <div className="card-heading">
              <h2>
                <ShieldCheck size={18} />
                Seu progresso é seu
              </h2>
            </div>
            <p className="field-description">
              Tudo fica neste computador, em um banco local. Exporte um backup para guardar uma cópia das matérias, sessões, caderno e configurações.
            </p>
            <div className="backup-actions">
              <button className="button secondary" type="button" onClick={() => backup('export')}>
                <Download size={15} />
                Exportar backup
              </button>
              <button className="button secondary" type="button" onClick={() => backup('import')}>
                <Upload size={15} />
                Restaurar backup
              </button>
              <button className="text-button" type="button" onClick={() => window.studyblocks.window('data')}>
                <FolderOpen size={14} />
                Abrir pasta dos dados
              </button>
            </div>
          </section>
        </div>
      </div>
      {dirty || saving ? (
        <div className="settings-save-bar">
          <span>Salve para aplicar as configurações.</span>
          <button className="button primary" type="submit" disabled={saving}>
            <Check size={16} />
            {saving ? 'Salvando…' : 'Salvar personalização'}
          </button>
        </div>
      ) : null}
    </form>
  );
}

function Toggle({ label, value, onChange }) {
  return (
    <label className="toggle-row">
      <span>{label}</span>
      <input type="checkbox" checked={value} onChange={(event) => onChange(event.target.checked)} />
      <i aria-hidden="true" />
    </label>
  );
}
