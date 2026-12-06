import React from 'react';
import { Minus, Pause, Play, Square, Trash2 } from 'lucide-react';
import { CountdownBar } from '../CountdownBar.jsx';
import { Pet } from '../Pet.jsx';
import { IconButton } from '../ui.jsx';
import { names } from '../utils.js';

export function PetWidget({
  wrapperClass,
  modeButtons,
  subjectPicker,
  timer,
  controls,
  petProps,
  showPet,
  showBubble,
  subjectColor,
  onHide,
  onError,
  children,
}) {
  const { active, barOnly, countdown, isOvertime, kind, timeLabel } = timer;
  const { busy, onStart, onToggle, onFinish, onDiscard } = controls;
  const petClass = showPet ? '' : 'pet-hidden';
  const bubbleClass = showBubble ? '' : 'bubble-hidden';

  return (
    <div className={`pet-widget mode-view ${petClass} ${bubbleClass} ${wrapperClass}`}>
      <div className="pet-widget-toolbar">
        {modeButtons}
        <IconButton icon={Minus} label="Recolher para a bandeja" onClick={onHide} />
      </div>
      {showBubble ? (
        <div className="pet-bubble" style={{ '--subject-color': subjectColor }}>
          <div className="pet-bubble-subject">{subjectPicker}</div>
          {active ? (
            <>
              {barOnly ? <CountdownBar {...countdown} compact /> : <b>{timeLabel}</b>}
              <small>{!active.running ? 'Pausado' : isOvertime ? 'Meta atingida!' : names[kind]}</small>
            </>
          ) : null}
        </div>
      ) : null}
      {showPet ? (
        <div className="pet-drag-zone pet-interaction-zone">
          <Pet {...petProps} interactive draggable onError={onError} />
        </div>
      ) : null}
      <div className="pet-quick-actions">
        {active ? (
          <>
            <IconButton
              icon={active.running ? Pause : Play}
              label={active.running ? 'Pausar bloco' : 'Retomar bloco'}
              disabled={busy}
              onClick={onToggle}
            />
            <IconButton icon={Square} label="Encerrar e salvar bloco" disabled={busy} onClick={onFinish} />
            <IconButton icon={Trash2} label="Descartar sessão" disabled={busy} onClick={onDiscard} />
          </>
        ) : (
          <IconButton icon={Play} label="Iniciar bloco" disabled={busy} onClick={onStart} />
        )}
      </div>
      {children}
    </div>
  );
}
