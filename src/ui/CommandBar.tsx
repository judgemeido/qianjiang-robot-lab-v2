import type { ThemeMode } from '../core/game-contract';

export interface CommandBarProps {
  totalStars: number;
  unlocked: number;
  theme: ThemeMode;
  muted: boolean;
  inExperiment?: boolean;
  onBack: () => void;
  onOpenCodex: () => void;
  onToggleTheme: () => void;
  onToggleMuted: () => void;
}

export function CommandBar({ totalStars, unlocked, theme, muted, inExperiment = false, onBack, onOpenCodex, onToggleTheme, onToggleMuted }: CommandBarProps) {
  return <header className="command-header">
    <div className="ef-tribar" aria-hidden="true" />
    <div className="command-bar">
      <div className="command-brand">
        <svg className="command-mark" viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <path d="M6 10h22l14 14-14 14H6V10Z" stroke="currentColor" strokeWidth="2" />
          <path d="M15 17h10l7 7-7 7H15V17Z" fill="currentColor" />
          <path d="M6 24h9M24 2v8M24 38v8" stroke="currentColor" strokeWidth="2" />
        </svg>
        <div><p className="ef-eyebrow">HANGZHOU EMBODIED LAB</p><p className="command-title">钱塘·具身智造实验室</p></div>
      </div>
      <div className="command-stats" aria-label="实验总进度"><span className="tabular">{totalStars} / 72 <span aria-label="星">★</span></span><span>图鉴 <b className="tabular">{unlocked}/24</b></span></div>
      <nav className="command-actions" aria-label="实验室工具">
        {inExperiment && <button className="ef-btn" type="button" onClick={onBack}>返回总控台</button>}
        <button className="ef-btn" type="button" onClick={onOpenCodex}>科普图鉴 <kbd>Tab</kbd></button>
        <button className="ef-btn" type="button" onClick={onToggleTheme} aria-label={`切换为${theme === 'light' ? '深色夜班' : '浅色纸面'}`}>{theme === 'light' ? '浅色纸面' : '深色夜班'}</button>
        <button className="ef-btn" type="button" onClick={onToggleMuted} aria-pressed={!muted}>{muted ? '静音' : '音效开'}</button>
      </nav>
    </div>
  </header>;
}

export default CommandBar;
