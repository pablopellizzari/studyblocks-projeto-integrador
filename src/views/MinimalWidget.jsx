import React from 'react';
import { Minus } from 'lucide-react';
import { CountdownBar } from '../CountdownBar.jsx';
import { Pet } from '../Pet.jsx';
import { IconButton, Progress } from '../ui.jsx';
import { names } from '../utils.js';
import { TimerActions } from './TimerActions.jsx';

export function MinimalWidget({
  brandIcon,
  wrapperClass,
  modeButtons,
  subjectPicker,
  timer,
  controls,
  petProps,
  showPet,
  onHide,
  children,
}) {
  const { active, barOnly, countdown, isOvertime, kind, progress, timeLabel } = timer;

  return (
    <div className={`mini-widget mode-view ${wrapperClass}`}>
      <header className="mini-header drag">
        <span>
          <img className="app-brand-icon" src={brandIcon} width="18" height="18" alt="" /> STUDYBLOCKS
        </span>
        {modeButtons}
        <IconButton icon={Minus} label="Recolher para a bandeja" onClick={onHide} />
      </header>
      <div className={`mini-content ${showPet ? 'mini-with-pet' : ''}`}>
        <div className="mini-timer">
          {barOnly ? (
            <CountdownBar {...countdown} compact />
          ) : (
            <>
              <div className="mini-timer-line">
                <div className={`mini-clock ${isOvertime ? 'overtime' : ''}`}>{timeLabel}</div>
                {active ? <span>{!active.running ? 'Pausado' : names[kind]}</span> : null}
              </div>
              <Progress value={progress} label="Tempo restante do bloco" />
            </>
          )}
        </div>
        {showPet ? (
          <div className="mini-pet">
            <Pet {...petProps} interactive pressEnabled={false} />
          </div>
        ) : null}
        <div className="mini-footer">
          <div className="mini-subject">{subjectPicker}</div>
          <TimerActions active={active} kind={kind} {...controls} compact />
        </div>
      </div>
      {children}
    </div>
  );
}
