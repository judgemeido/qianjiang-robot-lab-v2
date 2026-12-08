import { useEffect, useRef } from 'react';
import type { ExperimentResult, GameModule } from '../core/game-contract';

export interface LabReportModalProps {
  open: boolean;
  module: GameModule;
  levelIndex: 0 | 1 | 2;
  result: ExperimentResult | null;
  onRetry: () => void;
  onNextLevel: () => void;
  onBackToHub: () => void;
  onOpenCodexEntry: (codexId: string) => void;
  onClose: () => void;
}

export function LabReportModal({ open, module, levelIndex, result, onRetry, onNextLevel, onBackToHub, onOpenCodexEntry, onClose }: LabReportModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { meta } = module;
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return <dialog ref={dialogRef} className="ef-dialog" closedby="any" aria-labelledby="report-title" onClose={onClose} onCancel={onClose} onClick={event => { if (event.target === dialogRef.current) onClose(); }}>
    <div className="ef-modal-panel">
      <header className="ef-modal-header"><p className="ef-eyebrow">LAB REPORT · {meta.code}</p><h2 id="report-title">实验报告</h2><div className="ef-tribar" aria-hidden="true" /></header>
      {result ? <div className="ef-modal-content">
        <div className="report-status"><span className={result.passed ? 'ef-status-pass' : 'ef-status-fail'}>{result.passed ? '实验通过' : '尚未通过'}</span><strong className="report-stars tabular" aria-label={`${result.stars} 颗星`}>{'★'.repeat(result.stars)}{'☆'.repeat(3 - result.stars)}</strong></div>
        <h3>{result.headline}</h3><p>{result.summary}</p>
        <table className="report-metrics"><caption>测量结果</caption><tbody>{result.metrics.map((metric, index) => <tr key={`${metric.label}-${index}`}><th scope="row">{metric.label}</th><td>{metric.value}</td>{metric.status && <td>{metric.status}</td>}</tr>)}</tbody></table>
        <article className="principle-insight ef-board"><p className="ef-eyebrow">原理发现</p><h3>{result.insightCard.principleName}</h3><p>{result.insightCard.whatYouObserved}</p><p>{result.insightCard.formulaOrRule}</p><p>{result.insightCard.hangzhouCase}</p></article>
        <button type="button" className="ef-btn" onClick={() => onOpenCodexEntry(result.insightCard.codexId)}>打开已解锁的原理图鉴</button>
      </div> : <div className="ef-modal-content"><p>本关实验尚无结果。</p></div>}
      <footer className="ef-modal-actions"><button type="button" className="ef-btn ef-btn-primary" onClick={onRetry}>重做本关</button>{levelIndex < 2 && <button type="button" className="ef-btn" onClick={onNextLevel}>下一关</button>}<button type="button" className="ef-btn" onClick={onBackToHub}>返回大厅</button><button type="button" className="ef-btn" onClick={onClose}>关闭</button></footer>
    </div>
  </dialog>;
}

export default LabReportModal;
