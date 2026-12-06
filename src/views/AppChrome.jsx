import React, { useEffect } from 'react';
import { Eye, EyeOff, PanelTop, RectangleHorizontal, Sparkles, X } from 'lucide-react';
import { IconButton } from '../ui.jsx';

const modes = [
  ['full', 'Visualização completa', PanelTop],
  ['minimal', 'Visualização reduzida', RectangleHorizontal],
  ['pet', 'Visualização mínima', Sparkles],
];

export function ModeButtons({ mode, showPet, busy, onModeChange, onTogglePet }) {
  return (
    <div className="mode-buttons">
      {modes.map(([id, label, Icon]) => (
        <IconButton key={id} icon={Icon} label={label} data-active={mode === id} onClick={() => onModeChange(id)} />
      ))}
      <IconButton
        icon={showPet ? EyeOff : Eye}
        label={showPet ? 'Ocultar pet' : 'Mostrar pet'}
        disabled={busy}
        onClick={onTogglePet}
      />
    </div>
  );
}

export function Toast({ toast, onDismiss }) {
  return (
    <div className="toast" role="status">
      <button type="button" className="toast-button" onClick={onDismiss}>
        {!toast.plain && <Sparkles size={15} aria-hidden="true" />}
        <span>{toast.text}</span>
        <X className="toast-close" size={15} aria-hidden="true" />
        <span className="visually-hidden">. Fechar aviso</span>
      </button>
    </div>
  );
}

export function XpNotice({ xpNotice, onDone }) {
  useEffect(() => {
    const timeout = setTimeout(onDone, 4200);
    return () => clearTimeout(timeout);
  }, [onDone]);

  return (
    <div className="xp-notice-stage" role="status">
      <div className="xp-notice-card">
        <IconButton icon={X} label="Fechar aviso de XP" className="icon-button xp-notice-dismiss" onClick={onDone} />
        <span className="xp-notice-star">✦</span>
        <span className="eyebrow">{xpNotice.levelUp ? 'NOVO NÍVEL DESBLOQUEADO' : 'TEMPO BEM INVESTIDO'}</span>
        <h2>{xpNotice.levelUp ? `Nível ${xpNotice.level}!` : 'Mais um passo!'}</h2>
        <p>{xpNotice.subject}</p>
        <b>+{xpNotice.xp} XP</b>
      </div>
      {Array.from({ length: 14 }, (_, index) => (
        <i
          key={index}
          className="pixel-confetti"
          style={{
            '--i': index,
            left: `${23 + ((index * 17) % 54)}%`,
            background: ['#bca4ef', '#8dceb6', '#e9bf87'][index % 3],
            animationDelay: `${(index % 4) * 0.06}s`,
          }}
        />
      ))}
    </div>
  );
}
