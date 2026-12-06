import React from 'react';
import './countdown-bar.css';
import { remainingPercent } from './timer-display.js';

export function CountdownBar({elapsed,target,paused=false,reached=false,compact=false}) {
  const percent=remainingPercent(elapsed,target);
  const status=reached?'Meta atingida':paused?'Em pausa':'';
  return <div className={`countdown ${compact?'countdown-compact':''} ${paused?'is-paused':''} ${reached?'is-reached':''}`}>
    {status&&<div className="countdown-caption">{status}</div>}
    <div className="countdown-track" role="progressbar" aria-label="Tempo restante do bloco"
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}
      aria-valuetext={`${Math.round(percent)}% restantes.${status?' '+status+'.':''}`}>
      <div className="countdown-fill" style={{width:`${percent}%`}}/>
    </div>
  </div>;
}
