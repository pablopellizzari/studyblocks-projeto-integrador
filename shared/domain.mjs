import { randomUUID } from 'node:crypto';
import { MAX_PLANS, PLAN_TOPIC_MAX, planningProgress, repeatRoutine, validPlanDate, weeklyPending, weekStart } from './planning.mjs';
import { PETS } from './collection.mjs';
import { COLORS, deleteSubject, getSubject, saveSubject } from './subjects.mjs';

export { COLORS };

// SQLite and exported backups used these IDs before the pets were renamed.
const legacyPetIds = new Map([['kurisu', 'chris'], ['suzuha', 'suzu'], ['okabe', 'oak']]);
const starterPet = PETS.find(pet => pet.starter);
export const DEFAULTS = Object.freeze({
  studyMinutes: 50, breakMinutes: 10, reviewMinutes: 15, dailyGoal: 120,
  petName: starterPet.name, petId: starterPet.id, accent: 'violet', theme: 'dark',
  sound: true, volume: 35, reducedMotion: false, alwaysOnTop: true, autoBreak: false,
  showPetBubble: true, showPet: true, timerDisplay: 'numbers', highlightPendingSubjects: true
});

const timerKinds = ['study', 'review', 'break'];
const timerMinutes = { study: 'studyMinutes', review: 'reviewMinutes', break: 'breakMinutes' };
const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
const fail = message => { throw new Error(message); };

export const localDate = (time = Date.now()) => {
  const date = new Date(time);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};

export function initialState() {
  return {
    version: 1, subjects: [], sessions: [], notes: [], plans: [],
    routine: null, settings: { ...DEFAULTS }, active: null, lastStudyId: null
  };
}

export function elapsed(active, now = Date.now()) {
  if (!active) return 0;
  return active.elapsedMs + (active.running ? Math.max(0, now - active.anchor) : 0);
}

export function levelInfo(seconds) {
  const totalXp = Math.floor(seconds / 30);
  let xp = totalXp;
  let level = 1;
  while (xp >= level * 120) {
    xp -= level * 120;
    level++;
  }
  const next = level * 120;
  return { level, xp, next, percent: 100 * xp / next, totalXp };
}

export function sessionDeletion(state, id) {
  const session = state.sessions.find(item => item.id === id) ?? fail('Bloco não encontrado no histórico.');
  if (state.active?.kind === 'break' && state.active.parentId === id) {
    fail('Encerre ou descarte o descanso em andamento antes de excluir o estudo que o originou.');
  }
  // A recorded break belongs to its original study block and cannot become an orphan.
  const ids = new Set([id, ...state.sessions.filter(item => item.kind === 'break' && item.parentId === id).map(item => item.id)]);
  const seconds = state.sessions
    .filter(item => item.subjectId === session.subjectId && item.kind !== 'break')
    .reduce((sum, item) => sum + item.seconds, 0);
  const before = levelInfo(seconds);
  const after = levelInfo(seconds - (session.kind === 'break' ? 0 : session.seconds));
  return { session, ids, linkedBreaks: ids.size - 1, xpRemoved: before.totalXp - after.totalXp, beforeLevel: before.level, afterLevel: after.level };
}

const backupCollections = ['subjects', 'sessions', 'notes', 'plans'];
const colorPattern = /^#[0-9a-f]{6}$/i;

function validateSubjects(subjects) {
  const ids = new Set();
  for (const subject of subjects) {
    if (!subject || typeof subject.id !== 'string' || ids.has(subject.id) ||
        typeof subject.name !== 'string' || !subject.name.trim() || subject.name.trim().length > 80 ||
        !colorPattern.test(subject.color) || !integer(subject.goal, 1, 10000)) {
      fail('O backup contém uma matéria inválida.');
    }
    ids.add(subject.id);
  }
  return ids;
}

function validateSessions(sessions, subjects) {
  const byId = new Map();
  for (const session of sessions) {
    if (!session || typeof session.id !== 'string' || byId.has(session.id) ||
        !subjects.has(session.subjectId) || !timerKinds.includes(session.kind) ||
        !Number.isFinite(session.startedAt) || !Number.isFinite(session.endedAt) ||
        session.endedAt < session.startedAt || !integer(session.seconds, 0, 315360000) ||
        typeof session.note !== 'string' || session.note.length > 20000) {
      fail('O backup contém uma sessão inválida.');
    }
    if (session.targetSeconds !== undefined && !integer(session.targetSeconds, 60, 14400)) {
      fail('O backup contém uma meta de bloco inválida.');
    }
    byId.set(session.id, session);
  }
  for (const session of sessions) {
    if (session.kind === 'break' && (!byId.has(session.parentId) || byId.get(session.parentId).kind === 'break')) {
      fail('O backup contém um intervalo sem sessão.');
    }
  }
}

function validateRecords(records, subjects, valid, message) {
  const ids = new Set();
  for (const record of records) {
    if (!record || typeof record.id !== 'string' || ids.has(record.id) || !subjects.has(record.subjectId)) {
      fail('O backup contém registros inválidos.');
    }
    if (!valid(record)) fail(message);
    ids.add(record.id);
  }
}

export function validateBackup(raw) {
  if (!raw || raw.version !== 1 || !backupCollections.every(key => Array.isArray(raw[key]) && raw[key].length <= 100000)) {
    fail('Este arquivo não é um backup válido do Studyblocks.');
  }
  const subjects = validateSubjects(raw.subjects);
  validateSessions(raw.sessions, subjects);
  validateRecords(raw.notes, subjects, note =>
    ['note', 'error'].includes(note.kind) && typeof note.text === 'string' &&
    note.text.length <= 20000 && Number.isFinite(note.createdAt) && typeof note.resolved === 'boolean',
    'O backup contém uma anotação inválida.');
  validateRecords(raw.plans, subjects, plan =>
    /^\d{4}-\d{2}-\d{2}$/.test(plan.date) && integer(plan.blocks, 1, 24) && typeof plan.done === 'boolean',
    'O backup contém um planejamento inválido.');
  for (const plan of raw.plans) {
    if (plan.topic !== undefined && !validTopic(plan.topic)) fail('O backup contém um assunto inválido.');
  }
  if (raw.routine != null && (!validPlanDate(raw.routine.week) || weekStart(raw.routine.week) !== raw.routine.week)) {
    fail('O backup contém uma rotina semanal inválida.');
  }

  // Copy only the current schema. Legacy fields do not get re-exported.
  const state = initialState();
  for (const key of backupCollections) state[key] = structuredClone(raw[key]);
  state.routine = structuredClone(raw.routine ?? null);
  const { petId = DEFAULTS.petId } = raw.settings ?? {};
  state.settings = validateSettings({ ...raw.settings, petId: legacyPetIds.get(petId) ?? petId });
  return state;
}

export function validateSettings(input) {
  const next = { ...DEFAULTS, ...input };
  for (const key of Object.values(timerMinutes)) {
    if (!integer(next[key], 1, 240)) fail('As durações devem ficar entre 1 e 240 minutos.');
  }
  if (!integer(next.dailyGoal, 10, 1440) || !integer(next.volume, 0, 100)) fail('Meta ou volume inválido.');
  const options = {
    petId: PETS.map(pet => pet.id), accent: ['violet', 'mint', 'amber'],
    theme: ['dark', 'light'], timerDisplay: ['numbers', 'bar']
  };
  for (const [key, values] of Object.entries(options)) {
    if (!values.includes(next[key])) fail('Personalização inválida.');
  }
  next.petName = PETS.find(pet => pet.id === next.petId).name;
  for (const key of ['sound', 'reducedMotion', 'alwaysOnTop', 'autoBreak', 'showPetBubble', 'showPet', 'highlightPendingSubjects']) {
    if (typeof next[key] !== 'boolean') fail('Configuração inválida.');
  }
  return Object.fromEntries(Object.keys(DEFAULTS).map(key => [key, next[key]]));
}

function validTopic(topic) {
  return typeof topic === 'string' && topic.length <= PLAN_TOPIC_MAX && !/[\r\n]/.test(topic);
}

function savePlan(state, { id, subjectId, date, blocks, topic: inputTopic }) {
  const plan = id ? state.plans.find(item => item.id === id) ?? fail('Plano não encontrado.') : null;
  const subject = getSubject(state, subjectId);
  const topic = inputTopic === undefined ? (plan?.topic ?? '') : inputTopic;
  if (subject.archived && plan?.subjectId !== subject.id) fail('Restaure a matéria antes de planejar.');
  if (!validPlanDate(date) || !integer(blocks, 1, 24)) fail('Data ou quantidade de blocos inválida.');
  if (!validTopic(topic)) fail(`O assunto deve ter até ${PLAN_TOPIC_MAX} caracteres em uma linha.`);

  const fields = { subjectId, date, blocks, topic: topic.trim() };
  if (plan) Object.assign(plan, fields);
  else {
    if (state.plans.length >= MAX_PLANS) fail('O limite de blocos planejados foi atingido.');
    state.plans.push({ id: randomUUID(), ...fields, done: false });
  }
}

function validateSessionNote(note) {
  if (typeof note !== 'string' || note.length > 20000) fail('A anotação deve ter até 20 mil caracteres.');
}

export class StudyEngine {
  constructor(state = initialState(), now = () => Date.now(), save = () => {}) {
    this.state = state;
    this.now = now;
    this.save = save;
    this.event = null;
  }

  persist() {
    this.save(this.checkpoint());
  }

  checkpoint() {
    const state = structuredClone(this.state);
    if (state.active) {
      const now = this.now();
      state.active.elapsedMs = elapsed(state.active, now);
      state.active.anchor = now;
    }
    return state;
  }

  snapshot() {
    const now = this.now();
    const state = structuredClone(this.state);
    const plans = planningProgress(state, now);
    return {
      ...state, plans, weeklyPending: weeklyPending(state, plans, now),
      now, elapsedMs: elapsed(state.active, now), event: this.event
    };
  }

  syncRoutine(now = this.now()) {
    if (this.state.routine && repeatRoutine(this.state, localDate(now), randomUUID)) this.persist();
  }

  emit(type) {
    this.event = { type, id: randomUUID(), at: this.now() };
  }

  subject(id) {
    return getSubject(this.state, id);
  }

  run(action, payload = {}) {
    const previousState = structuredClone(this.state);
    const previousEvent = this.event;
    const now = this.now();
    // Both IPC and HTTP use this commit boundary, so a rejected write cannot leak into the next snapshot.
    try {
      if (this.state.routine) repeatRoutine(this.state, localDate(now), randomUUID);
      this.apply(action, payload, now);
      this.persist();
    } catch (error) {
      this.state = previousState;
      this.event = previousEvent;
      throw error;
    }
    return this.snapshot();
  }

  apply(action, payload, now) {
    const state = this.state;
    const { id } = payload;
    switch (action) {
      case 'subject.save':
        saveSubject(state, payload, randomUUID);
        break;
      case 'subject.delete':
        deleteSubject(state, id);
        break;
      case 'subject.archive': {
        if (state.active?.subjectId === id) fail('Encerre o bloco desta matéria antes de arquivar.');
        const subject = this.subject(id);
        subject.archived = !subject.archived;
        break;
      }
      case 'timer.start':
        this.startTimer(payload, now);
        break;
      case 'timer.toggle': {
        const active = state.active ?? fail('Inicie um bloco primeiro.');
        active.elapsedMs = elapsed(active, now);
        active.anchor = now;
        active.running = !active.running;
        this.emit(active.running ? 'resume' : 'pause');
        break;
      }
      case 'timer.note':
        if (!state.active) fail('Inicie um bloco para anotar.');
        if (id && id !== state.active.id) fail('A sessão desta anotação já foi encerrada.');
        validateSessionNote(payload.note);
        state.active.note = payload.note;
        break;
      case 'timer.discard':
        if (!state.active) fail('Não há bloco em andamento.');
        if (id && id !== state.active.id) fail('A sessão mudou. Confira o bloco atual antes de descartar.');
        state.active = null;
        this.emit('discard');
        break;
      case 'timer.finish':
        this.finishTimer(now);
        break;
      case 'session.note': {
        const session = state.sessions.find(item => item.id === id) ??
          (state.active?.id === id ? state.active : null) ?? fail('Sessão não encontrada.');
        if (typeof payload.note !== 'string' || payload.note.length > 20000) fail('Anotação inválida.');
        session.note = payload.note;
        break;
      }
      case 'session.delete':
        this.removeSession(id);
        break;
      case 'note.save':
        this.saveNote(payload, now);
        break;
      case 'note.resolve': {
        const note = state.notes.find(item => item.id === id) ?? fail('Anotação não encontrada.');
        note.resolved = !note.resolved;
        break;
      }
      case 'note.delete':
        state.notes = state.notes.filter(item => item.id !== id);
        break;
      case 'plan.save':
        savePlan(state, payload);
        break;
      case 'plan.repeat':
        if (typeof payload.enabled !== 'boolean') fail('Opção de rotina inválida.');
        state.routine = payload.enabled ? (state.routine ?? { week: weekStart(localDate(now)) }) : null;
        break;
      case 'plan.toggle': {
        const plan = state.plans.find(item => item.id === id) ?? fail('Plano não encontrado.');
        plan.done = !plan.done;
        break;
      }
      case 'plan.delete':
        state.plans = state.plans.filter(item => item.id !== id);
        break;
      case 'settings.save':
        state.settings = validateSettings({ ...state.settings, ...payload });
        break;
      default:
        fail('Ação desconhecida.');
    }
  }

  startTimer({ subjectId, kind }, now) {
    const state = this.state;
    if (state.active) fail('Encerre a sessão atual antes de iniciar outra.');
    const subject = this.subject(subjectId);
    if (subject.archived) fail('Restaure a matéria antes de estudar.');
    if (!timerKinds.includes(kind)) fail('Tipo de bloco inválido.');
    if (kind === 'break' && (!state.lastStudyId || state.sessions.some(item => item.parentId === state.lastStudyId))) {
      fail('Conclua um estudo antes de iniciar um intervalo.');
    }
    const parent = kind === 'break' ? state.sessions.find(item => item.id === state.lastStudyId) : null;
    state.active = {
      id: randomUUID(), subjectId: parent?.subjectId || subjectId, kind,
      parentId: parent?.id || null, targetSeconds: state.settings[timerMinutes[kind]] * 60,
      startedAt: now, elapsedMs: 0, anchor: now, running: true, notified: false, note: ''
    };
    this.emit(kind === 'break' ? 'rest' : 'start');
  }

  finishTimer(now) {
    const state = this.state;
    const active = state.active ?? fail('Não há bloco em andamento.');
    const { id, subjectId, kind, parentId, targetSeconds, startedAt, note } = active;
    state.sessions.push({
      id, subjectId, kind, parentId, startedAt, endedAt: now,
      seconds: Math.floor(elapsed(active, now) / 1000), targetSeconds, note
    });
    if (kind !== 'break') state.lastStudyId = id;
    state.active = null;
    this.emit(kind === 'break' ? 'restEnd' : 'complete');
  }

  removeSession(id) {
    const state = this.state;
    const { ids } = sessionDeletion(state, id);
    state.sessions = state.sessions.filter(item => !ids.has(item.id));
    if (ids.has(state.lastStudyId)) {
      const last = state.sessions.reduce((previous, item) =>
        item.kind !== 'break' && (!previous || item.endedAt >= previous.endedAt) ? item : previous, null);
      state.lastStudyId = last?.id ?? null;
    }
    this.emit('sessionDeleted');
  }

  saveNote({ id, subjectId, kind, text }, now) {
    this.subject(subjectId);
    const trimmed = typeof text === 'string' ? text.trim() : '';
    if (!trimmed || trimmed.length > 20000) fail('Preencha um nome válido.');
    if (!['note', 'error'].includes(kind)) fail('Tipo de anotação inválido.');
    const note = id ? this.state.notes.find(item => item.id === id) ?? fail('Anotação não encontrada.') : null;
    const fields = { subjectId, kind, text: trimmed };
    if (note) Object.assign(note, fields);
    else this.state.notes.push({ id: randomUUID(), ...fields, createdAt: now, resolved: false });
  }

  tick() {
    const now = this.now();
    this.syncRoutine(now);
    const active = this.state.active;
    if (!active?.running || active.notified || elapsed(active, now) < active.targetSeconds * 1000) return false;
    active.notified = true;
    this.emit('target');
    this.persist();
    return true;
  }

  recover() {
    const active = this.state.active;
    if (!active) return false;
    active.running = false;
    active.anchor = this.now();
    this.emit('recovered');
    this.persist();
    return true;
  }

  shutdown() {
    if (this.state.active) this.run('timer.finish');
  }
}
