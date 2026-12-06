import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Blocks,
  CalendarDays,
  Check,
  Coffee,
  NotebookPen,
  PawPrint,
  Plus,
  RotateCcw,
  Sparkles,
  Timer,
} from 'lucide-react';
import { CountdownBar } from '../CountdownBar.jsx';
import { DailyQuote } from '../DailyQuote.jsx';
import { Pet } from '../Pet.jsx';
import { IconButton, Progress } from '../ui.jsx';
import { duration, levelInfo, localDate, names, subjectSeconds } from '../utils.js';
import { TimerActions } from './TimerActions.jsx';

const timerTabs = [
  ['study', Timer],
  ['break', Coffee],
  ['review', RotateCcw],
];

export function FocusPage({
  state,
  subject,
  subjectPicker,
  timer,
  controls,
  petProps,
  onKindChange,
  onOpenCollection,
  onOpenPlanner,
  act,
}) {
  const { settings, sessions, lastStudyId } = state;
  const { active, kind, barOnly, countdown, isOvertime, timeLabel, progress } = timer;
  const canTakeBreak = lastStudyId && !sessions.some((session) => session.parentId === lastStudyId);
  const date = localDate();

  return (
    <>
      <div className={`focus-layout ${settings.showPet ? '' : 'focus-pet-hidden'}`}>
        <section className="card focus-card">
          <div className="timer-tabs" role="tablist" aria-label="Tipo de bloco">
            {timerTabs.map(([id, Icon]) => (
              <button
                key={id}
                role="tab"
                aria-selected={kind === id}
                disabled={Boolean(active) || (id === 'break' && !canTakeBreak)}
                className={kind === id ? 'selected' : ''}
                onClick={() => onKindChange(id)}
              >
                <Icon size={15} />
                {id === 'review' ? 'Caderno de erros' : names[id]}
              </button>
            ))}
          </div>
          <div className="subject-select">
            <span>ESTUDANDO AGORA</span>
            {subjectPicker}
          </div>
          <div className={`timer-display ${isOvertime ? 'overtime' : ''}`}>
            {barOnly ? <CountdownBar {...countdown} /> : <span>{timeLabel}</span>}
          </div>
          {!barOnly ? (
            <div className="timer-progress">
              <Progress value={progress} label="Tempo restante do bloco" />
            </div>
          ) : null}
          <TimerActions active={active} kind={kind} {...controls} />
          <div className="keyboard-hint">
            <kbd>Ctrl</kbd>
            <kbd>Shift</kbd>
            <kbd>Espaço</kbd>
            <span>para pausar ou retomar</span>
          </div>
        </section>
        {settings.showPet ? (
          <section className="card companion-panel" aria-label="Pet">
            <div className="card-heading companion-tools">
              <h2>{settings.petName}</h2>
              <IconButton icon={PawPrint} label="Escolher pet" onClick={onOpenCollection} />
            </div>
            <div className="companion-portrait">
              <Pet {...petProps} interactive pressEnabled={false} />
            </div>
            <DailyQuote quote={state.dailyQuote} />
          </section>
        ) : null}
      </div>
      <FocusStats state={state} subject={subject} date={date} elapsed={countdown.elapsed} />
      <div className="lower-grid">
        <TodayPlans state={state} date={date} onOpenPlanner={onOpenPlanner} act={act} />
        <section className="card quick-note">
          <div className="card-heading">
            <h2>Anotação do bloco</h2>
            <NotebookPen size={16} />
          </div>
          <SessionNote active={active} act={act} />
        </section>
      </div>
    </>
  );
}

function FocusStats({ state, subject, date, elapsed }) {
  const today = state.sessions.filter((session) => session.kind !== 'break' && localDate(session.startedAt) === date);
  const completedSeconds = today.reduce((sum, session) => sum + session.seconds, 0);
  const activeSeconds = state.active && state.active.kind !== 'break' ? elapsed : 0;
  const todaySeconds = completedSeconds + activeSeconds;
  const goalSeconds = state.settings.dailyGoal * 60;
  const level = levelInfo(subject ? subjectSeconds(state, subject.id) : 0);

  return (
    <div className="stats-row">
      <div className="stat-card">
        <span className="stat-icon lavender">
          <Timer size={18} />
        </span>
        <div>
          <span>Foco de hoje</span>
          <b>
            {duration(todaySeconds)} <small>/ {duration(goalSeconds)}</small>
          </b>
          <Progress value={(todaySeconds / goalSeconds) * 100} />
        </div>
      </div>
      <div className="stat-card">
        <span className="stat-icon mint">
          <Blocks size={18} />
        </span>
        <div>
          <span>Blocos concluídos hoje</span>
          <b>{today.length.toString().padStart(2, '0')}</b>
        </div>
      </div>
      <div className="stat-card">
        <span className="stat-icon amber">
          <Sparkles size={18} />
        </span>
        <div>
          <span>{subject?.name || 'Sua próxima matéria'}</span>
          <b>
            Nível {level.level} <small>{level.xp} / {level.next} XP</small>
          </b>
          <Progress value={level.percent} color={subject?.color} />
        </div>
      </div>
    </div>
  );
}

function TodayPlans({ state, date, onOpenPlanner, act }) {
  const plans = state.plans.filter((plan) => plan.date === date).slice(0, 3);

  return (
    <section className="card today-card">
      <div className="card-heading">
        <h2>Hoje</h2>
        <button className="text-button" onClick={onOpenPlanner}>
          Ver planejamento <ArrowUpRight size={14} />
        </button>
      </div>
      {plans.length ? (
        plans.map((plan) => {
          const subject = state.subjects.find((subject) => subject.id === plan.subjectId);
          const label = plan.automaticDone ? 'Plano cumprido automaticamente' : plan.done ? 'Reabrir plano' : 'Concluir plano';

          return (
            <div className={`plan-row ${plan.done ? 'done' : ''}`} key={plan.id}>
              <button
                className="checkbox"
                aria-label={label}
                aria-pressed={plan.done}
                disabled={plan.automaticDone}
                onClick={() => act('plan.toggle', { id: plan.id })}
              >
                {plan.done ? <Check size={13} /> : null}
              </button>
              <i style={{ background: subject?.color }} />
              <span>{subject?.name}</span>
              <small>{plan.completedBlocks} / {plan.blocks} {plan.blocks === 1 ? 'bloco' : 'blocos'}</small>
            </div>
          );
        })
      ) : (
        <div className="inline-empty">
          <CalendarDays size={24} />
          <div>
            <b>Abra espaço para o que importa.</b>
            <p>Escolha as matérias que quer explorar hoje.</p>
          </div>
          <IconButton icon={Plus} label="Planejar meu dia" onClick={onOpenPlanner} />
        </div>
      )}
    </section>
  );
}

function SessionNote({ active, act }) {
  const [value, setValue] = useState(active?.note || '');

  useEffect(() => {
    setValue(active?.note || '');
  }, [active?.id]);

  return (
    <textarea
      aria-label="Anotação do bloco atual"
      disabled={!active}
      value={value}
      placeholder={active ? 'Uma ideia, uma dúvida, uma descoberta…' : 'Inicie um bloco para anotar suas descobertas…'}
      onChange={(event) => {
        const note = event.target.value;
        setValue(note);
        act('timer.note', { id: active.id, note });
      }}
      maxLength={20000}
    />
  );
}
