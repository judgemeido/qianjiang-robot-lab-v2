import { useEffect, useRef } from 'react';
import type { GameModule } from '../core/game-contract';
import { useSaveStore } from '../core/save-store';

export interface BriefingSheetProps {
  open: boolean;
  module: GameModule;
  levelIndex: 0 | 1 | 2;
  onSelectLevel: (idx: 0 | 1 | 2) => void;
  onStart: () => void;
  onClose: () => void;
}

export function BriefingSheet({ open, module, levelIndex, onSelectLevel, onStart, onClose }: BriefingSheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const save = useSaveStore();
  const { meta } = module;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return <dialog ref={dialogRef} className="ef-dialog" closedby="any" aria-labelledby="briefing-title" onClose={onClose} onCancel={onClose} onClick={event => { if (event.target === dialogRef.current) onClose(); }}>
    <div className="ef-modal-panel">
      <header className="ef-modal-header"><p className="ef-eyebrow">EXPERIMENT BRIEFING · {meta.code}</p><h2 id="briefing-title">实验简报</h2><div className="ef-tribar" aria-hidden="true" /></header>
      <div className="ef-modal-content">
        <p className="briefing-question">{meta.coreQuestion}</p>
        <p>{meta.hangzhouAnchor} · {meta.robotName} · {meta.scienceTopic}</p>
        <fieldset className="level-selector"><legend>选择实验关卡</legend>{meta.levels.map((level, index) => {
          const idx = index as 0 | 1 | 2;
          const stars = save.levels[meta.id]?.[idx]?.stars ?? 0;
          return <label className="level-option" key={level.code}><input type="radio" name={`briefing-${meta.id}`} checked={levelIndex === idx} onChange={() => onSelectLevel(idx)} /><span className="level-option-body"><span className="tabular">{level.code}</span><strong>{level.title}</strong><span>{level.goal}</span><span className="tabular" aria-label={`${stars} 颗星`}>{stars} / 3 ★</span></span></label>;
        })}</fieldset>
        <section><h3>对照实验</h3><p>{meta.controlGroupDesc}</p></section>
        <p className="controls-hint">操作提示：{meta.controlsHint || meta.levels[levelIndex].scienceFocus}</p>
      </div>
      <footer className="ef-modal-actions"><button type="button" className="ef-btn ef-btn-primary" onClick={onStart}>开始实验</button><button type="button" className="ef-btn" onClick={onClose}>关闭</button></footer>
    </div>
  </dialog>;
}

export default BriefingSheet;
