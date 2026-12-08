import { useEffect, useMemo, useRef, useState } from 'react';
import { SCIENCE_CODEX } from '../core/science-codex';
import { useSaveStore } from '../core/save-store';
import { GAME_MODULES } from '../games/registry';

export interface ScienceCodexModalProps { open: boolean; initialEntryId?: string | null; onClose: () => void }

export function ScienceCodexModal({ open, initialEntryId = null, onClose }: ScienceCodexModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const save = useSaveStore();
  const gameTabs = useMemo(() => GAME_MODULES.map(game => ({ id: game.meta.id, label: `${game.meta.number} ${game.meta.name}` })), []);
  const [category, setCategory] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(initialEntryId);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setSelectedId(initialEntryId);
    const entry = SCIENCE_CODEX.find(item => item.id === initialEntryId);
    setCategory(entry?.gameId ?? 'all');
  }, [open, initialEntryId]);

  const entries = SCIENCE_CODEX.filter(entry => category === 'all' || entry.gameId === category);
  const selected = entries.find(entry => entry.id === selectedId) ?? entries[0];
  const gameName = (gameId: string) => GAME_MODULES.find(game => game.meta.id === gameId)?.meta.name ?? gameId;

  return <dialog ref={dialogRef} className="ef-dialog codex-dialog" closedby="any" aria-labelledby="codex-title" onClose={onClose} onCancel={onClose} onClick={event => { if (event.target === dialogRef.current) onClose(); }}>
    <div className="ef-modal-panel codex-panel">
      <header className="ef-modal-header"><p className="ef-eyebrow">SCIENCE CODEX / 24 RECORDS</p><h2 id="codex-title">科学图鉴</h2><div className="ef-tribar" aria-hidden="true" /></header>
      <div className="codex-filters" role="group" aria-label="按游戏筛选"><button type="button" className="ef-chip" aria-pressed={category === 'all'} onClick={() => setCategory('all')}>全部 ({SCIENCE_CODEX.length})</button>{gameTabs.map(item => <button key={item.id} type="button" className="ef-chip" aria-pressed={category === item.id} onClick={() => setCategory(item.id)}>{item.label} ({SCIENCE_CODEX.filter(entry => entry.gameId === item.id).length})</button>)}</div>
      <div className="codex-layout">
        <nav className="codex-list" aria-label="科学原理条目">{entries.map(entry => {
          const unlocked = save.unlockedCodex.includes(entry.id);
          return <button key={entry.id} type="button" className="codex-entry" aria-current={selected?.id === entry.id ? 'true' : undefined} onClick={() => setSelectedId(entry.id)}>
            <span className="tabular">No.{entry.number}</span><strong>{entry.title}</strong><span className={unlocked ? 'codex-unlocked' : 'codex-locked'}>{unlocked ? '已解锁' : `待探索 · ${gameName(entry.gameId)}`}</span>
          </button>;
        })}</nav>
        {selected ? <article className="codex-reading" key={selected.id}>
          <p className="ef-eyebrow">{selected.category} / {selected.enTitle}</p><h3>{selected.title}</h3>
          <div className="codex-rule"><span>公式 / 规则</span><p>{selected.formula}</p></div>
          <p>{selected.summary}</p><p className="codex-analogy"><strong>可以这样理解</strong>{selected.plainAnalogy}</p>
          <section><h4>杭州具身智能连接</h4><p>{selected.hangzhouConnection}</p></section>
          <section><h4>在实验中观察</h4><p>{selected.howToObserveInGame}</p></section>
        </article> : <p>没有找到图鉴条目。</p>}
      </div>
      <footer className="ef-modal-actions"><button type="button" className="ef-btn" onClick={onClose}>关闭</button></footer>
    </div>
  </dialog>;
}

export default ScienceCodexModal;
