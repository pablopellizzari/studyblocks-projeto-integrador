import React from 'react';
import { Pause, Play, Square, Trash2 } from 'lucide-react';
import { IconButton } from '../ui.jsx';

export function TimerActions({ active, kind, compact = false, busy, onStart, onToggle, onFinish, onDiscard }) {
  const className = `timer-actions ${compact ? 'compact-actions' : ''}`;

  if (!active) {
    return (
      <div className={className}>
        <button className="button primary" disabled={busy} onClick={onStart}>
          <Play size={17} fill="currentColor" />
          <span>{kind === 'break' ? 'Iniciar descanso' : 'Iniciar bloco'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className={className}>
      <button
        className={`button ${active.running ? 'secondary' : 'primary'}`}
        disabled={busy}
        onClick={onToggle}
        aria-label={active.running ? 'Pausar bloco' : 'Retomar bloco'}
      >
        {active.running ? <Pause size={17} /> : <Play size={17} />}
        <span>{active.running ? 'Pausar' : 'Retomar'}</span>
      </button>
      <button className="button finish" disabled={busy} onClick={onFinish} aria-label="Encerrar e salvar bloco">
        <Square size={14} />
        <span>Encerrar</span>
      </button>
      {compact ? (
        <IconButton icon={Trash2} label="Descartar sessão" disabled={busy} onClick={onDiscard} />
      ) : (
        <button className="button discard" disabled={busy} onClick={onDiscard} aria-label="Descartar sessão">
          <Trash2 size={14} />
          <span>Descartar</span>
        </button>
      )}
    </div>
  );
}
