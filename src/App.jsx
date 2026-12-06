import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Collection } from './Collection.jsx';
import { History } from './History.jsx';
import { Notebook } from './Notebook.jsx';
import { Customize, Planner } from './Panels.jsx';
import { SubjectSelector } from './SubjectSelector.jsx';
import { SubjectForm, Subjects } from './Subjects.jsx';
import { remainingPercent } from './timer-display.js';
import { clock, levelInfo, petMood, subjectSeconds } from './utils.js';
import { ModeButtons, Toast, XpNotice } from './views/AppChrome.jsx';
import { FocusPage } from './views/FocusPage.jsx';
import { FullLayout } from './views/FullLayout.jsx';
import { MinimalWidget } from './views/MinimalWidget.jsx';
import { PetWidget } from './views/PetWidget.jsx';

const api = window.studyblocks;
const brandIcon = import.meta.env.BASE_URL + 'icon.png';
const durationSettings = { study: 'studyMinutes', break: 'breakMinutes', review: 'reviewMinutes' };

function playChime(volume) {
  try {
    const audio = new AudioContext();
    [523.25, 659.25, 783.99].forEach((frequency, index) => {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      const start = audio.currentTime + index * 0.13;

      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime((volume / 100) * 0.12, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.5);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.55);
    });
    setTimeout(() => audio.close(), 1300);
  } catch {
    // Sem dispositivo de áudio, o aviso visual continua disponível.
  }
}

export default function App() {
  const [state, setState] = useState(null);
  const [page, setPage] = useState('focus');
  const [selected, setSelected] = useState('');
  const [kind, setKind] = useState('study');
  const [toast, setToast] = useState(null);
  const [subjectForm, setSubjectForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [xpNotice, setXpNotice] = useState(null);
  const eventRef = useRef(null);
  const toastTimer = useRef(null);
  const switchingMode = useRef(false);

  const dismissXpNotice = useCallback(() => setXpNotice(null), []);

  function dismissToast() {
    clearTimeout(toastTimer.current);
    setToast(null);
  }

  function say(text, plain = false) {
    clearTimeout(toastTimer.current);
    setToast({ text, plain });
    toastTimer.current = setTimeout(() => setToast(null), 4500);
  }

  useEffect(() => {
    if (!api) return;

    let alive = true;
    function accept(snapshot) {
      if (alive) setState(snapshot);
    }

    api.getState().then(accept);
    const unsubscribe = api.subscribe(accept);
    return () => {
      alive = false;
      unsubscribe();
      clearTimeout(toastTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!state?.event || state.event.id === eventRef.current) return;

    eventRef.current = state.event.id;
    if (state.event.type === 'target') {
      say('Meta atingida! O timer continua até você encerrar.');
      if (state.settings.sound) playChime(state.settings.volume);
    }
    if (state.event.type === 'recovered') {
      say('Sua sessão foi recuperada e está pausada.');
    }
  }, [state?.event?.id]);

  async function act(action, payload = {}) {
    setBusy(true);
    try {
      const result = await api.action(action, payload);
      if (result.canceled) return false;
      if (!result.ok) {
        say(result.error);
        return false;
      }

      setState(result.state);
      if (action === 'session.delete') setXpNotice(null);
      return true;
    } catch (error) {
      say(`Não foi possível salvar: ${error.message}`);
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (!api || !state) {
    return (
      <div className="startup">
        <img className="app-brand-icon" src={brandIcon} width="36" height="36" alt="" />
        {!api ? (
          <>
            <h1>Studyblocks é um aplicativo desktop.</h1>
            <p>Abra pelo executável do Windows ou pelo iniciador do projeto.</p>
          </>
        ) : (
          <p>Abrindo seu universo de estudos…</p>
        )}
      </div>
    );
  }

  const { mode, settings, active } = state;
  const subjects = state.subjects.filter((subject) => !subject.archived);
  const subject = active
    ? state.subjects.find((subject) => subject.id === active.subjectId)
    : subjects.find((subject) => subject.id === selected) || subjects[0];

  const elapsed = Math.floor(state.elapsedMs / 1000);
  const target = active?.targetSeconds ?? settings[durationSettings[kind]] * 60;
  const isOvertime = Boolean(active && elapsed >= target);
  const remaining = isOvertime ? elapsed - target : target - elapsed;

  const timer = {
    active,
    kind: active?.kind || kind,
    timeLabel: `${isOvertime ? '+' : ''}${clock(remaining)}`,
    isOvertime,
    barOnly: settings.timerDisplay === 'bar',
    progress: remainingPercent(elapsed, target),
    countdown: { elapsed, target, paused: Boolean(active && !active.running), reached: isOvertime },
  };

  async function setMode(next) {
    if (next === mode || switchingMode.current) return;

    switchingMode.current = true;
    let departure;
    try {
      if (!settings.reducedMotion && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        departure = document
          .querySelector('.mode-view')
          ?.animate(
            [{ opacity: 1 }, { opacity: 0.32 }],
            { duration: 85, easing: 'ease-in', fill: 'forwards' },
          );
        await departure?.finished;
      }
      await api.window('mode', next);
    } catch (error) {
      departure?.cancel();
      say(error.message);
    } finally {
      switchingMode.current = false;
    }
  }

  function chooseSubject(id) {
    if (active) return;
    setSelected(id);
    if (kind === 'break') setKind('study');
  }

  function addSubject() {
    setMode('full');
    setPage('subjects');
    setSubjectForm(true);
  }

  function openCollection() {
    setMode('full');
    setPage('collection');
  }

  function start() {
    if (!subject) {
      addSubject();
      return;
    }
    act('timer.start', { subjectId: subject.id, kind });
  }

  async function finish() {
    const wasBreak = active?.kind === 'break';
    const prior = subject ? subjectSeconds(state, subject.id) : 0;
    const before = levelInfo(prior);
    const after = levelInfo(prior + elapsed);
    const xp = after.totalXp - before.totalXp;

    if (!(await act('timer.finish'))) return;
    say(wasBreak ? 'Descanso registrado. Vamos para o próximo bloco?' : 'Bloco salvo. Cada minuto conta para sua evolução.');

    if (wasBreak) {
      setKind('study');
      return;
    }

    if (xp > 0) {
      setXpNotice({ id: Date.now(), xp, subject: subject.name, level: after.level, levelUp: after.level > before.level });
    }
    setKind('break');
    if (settings.autoBreak) await act('timer.start', { subjectId: subject.id, kind: 'break' });
  }

  async function discard() {
    if (!(await act('timer.discard'))) return;
    setKind('study');
    setXpNotice(null);
    say('Sessão descartada', true);
  }

  const subjectPicker = (
    <SubjectSelector
      subjects={subjects}
      subjectId={subject?.id}
      active={active}
      pending={settings.highlightPendingSubjects ? state.weeklyPending : undefined}
      onChange={chooseSubject}
      onAdd={addSubject}
    />
  );
  const modeButtons = (
    <ModeButtons
      mode={mode}
      showPet={settings.showPet}
      busy={busy}
      onModeChange={setMode}
      onTogglePet={() => act('settings.save', { showPet: !settings.showPet })}
    />
  );
  const toastMessage = toast ? <Toast toast={toast} onDismiss={dismissToast} /> : null;
  const petProps = {
    petId: settings.petId,
    mood: petMood(state),
    reactionAt: state.event?.at,
    name: settings.petName,
    reducedMotion: settings.reducedMotion,
  };
  const controls = { busy, onStart: start, onToggle: () => act('timer.toggle'), onFinish: finish, onDiscard: discard };
  const wrapperClass = `theme-${settings.theme} accent-${settings.accent} ${settings.reducedMotion ? 'reduce-motion' : ''}`;

  const widgetProps = {
    wrapperClass,
    modeButtons,
    subjectPicker,
    timer,
    controls,
    petProps,
    showPet: settings.showPet,
    onHide: () => api.window('hide'),
  };

  if (mode === 'pet') {
    return (
      <PetWidget
        {...widgetProps}
        showBubble={!settings.showPet || settings.showPetBubble}
        subjectColor={subject?.color}
        onError={say}
      >
        {toastMessage}
      </PetWidget>
    );
  }

  if (mode === 'minimal') {
    return (
      <MinimalWidget {...widgetProps} brandIcon={brandIcon}>
        {toastMessage}
      </MinimalWidget>
    );
  }

  function openSubjectForm() {
    setSubjectForm(true);
  }

  function selectSidebarSubject(id) {
    setSelected(id);
    setPage('focus');
  }

  const overlays = (
    <>
      {toastMessage}
      {xpNotice ? <XpNotice key={xpNotice.id} xpNotice={xpNotice} onDone={dismissXpNotice} /> : null}
      {subjectForm ? (
        <SubjectForm
          subject={subjectForm === true ? null : subjectForm}
          act={act}
          onClose={() => setSubjectForm(false)}
        />
      ) : null}
    </>
  );

  return (
    <FullLayout
      brandIcon={brandIcon}
      wrapperClass={wrapperClass}
      modeButtons={modeButtons}
      state={state}
      page={page}
      subjects={subjects}
      overlays={overlays}
      onPageChange={setPage}
      onSelectSubject={selectSidebarSubject}
      onAddSubject={openSubjectForm}
      onToggleAlwaysOnTop={() => act('settings.save', { alwaysOnTop: !settings.alwaysOnTop })}
      onWindowAction={api.window}
    >
      {page === 'focus' ? (
        <FocusPage
          state={state}
          subject={subject}
          subjectPicker={subjectPicker}
          timer={timer}
          controls={controls}
          petProps={petProps}
          onKindChange={setKind}
          onOpenCollection={openCollection}
          onOpenPlanner={() => setPage('planner')}
          act={act}
        />
      ) : null}
      {page === 'subjects' ? (
        <Subjects
          state={state}
          act={act}
          onAdd={openSubjectForm}
          onEdit={setSubjectForm}
          onStudy={(subject) => {
            selectSidebarSubject(subject.id);
            setKind('study');
          }}
        />
      ) : null}
      {page === 'planner' ? <Planner state={state} act={act} onAddSubject={openSubjectForm} /> : null}
      {page === 'notebook' ? <Notebook state={state} act={act} onAddSubject={openSubjectForm} /> : null}
      {page === 'history' ? <History state={state} act={act} say={say} /> : null}
      {page === 'collection' ? <Collection state={state} act={act} /> : null}
      {page === 'customize' ? <Customize state={state} act={act} say={say} /> : null}
    </FullLayout>
  );
}
