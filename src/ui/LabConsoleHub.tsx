import { useId, useState } from 'react';
import type { GameId } from '../core/game-contract';
import { getGameStars, getTotalStars, resetAllProgress, useSaveStore } from '../core/save-store';
import { SCIENCE_CODEX } from '../core/science-codex';
import { GAME_MODULES } from '../games/registry';

export interface LabConsoleHubProps {
  onStartExperiment: (gameId: GameId, levelIndex: number) => void;
  onOpenBriefing: (gameId: GameId, levelIndex: number) => void;
}

// 按实验主题关联导航，不代表设备来源或合作关系。
const ANCHOR_GROUPS = {
  '全部': GAME_MODULES.map(({ meta }) => meta.id),
  '宇树科技': ['qiantang-parkour', 'wulin-kungfu', 'huanglong-soccer'],
  '云深处': ['feilai-climb', 'xianghu-gait'],
  '强脑科技': ['hubin-guidedog'],
  '浙江大学': ['qiantang-battery', 'huanglong-soccer', 'yunhe-pingpong'],
} satisfies Record<string, GameId[]>;
type AnchorFilter = keyof typeof ANCHOR_GROUPS;

const BLUEPRINT_PATHS = [
  'M30 130h55l20-35 32 10 25-48 35 36 32-15 37 52h24 M92 94l24-28 29 12 16-32 M116 66l-5-26 26-10 18 19 M137 105l-8 34 25 16 M162 57l32-18 20 13',
  'M55 151h190 M150 53v55l-36 42 M150 108l39 42 M150 72l-44 15-26-31 M150 72l41-17 28 22 M135 29h30v24h-30z M98 151l52-14 51 14',
  'M35 37h230v116H35z M150 37v116 M35 70h30v50H35 M265 70h-30v50h30 M150 72a23 23 0 1 0 0 46a23 23 0 1 0 0-46 M85 85l40 12 50-32 40 48 M208 100l7 13-16-2',
  'M40 145h220 M82 86h86v36H82z M94 122l-12 23 M154 122l15 23 M168 87l17-23 22 8v23h-39 M128 86l-10-29 53-20 M211 53q30 18 0 38 M225 40q49 31 0 64 M43 55h24v40H43z',
  'M55 152h120 M95 152V126l34-42-29-45 19-13 48 54-31 48v24 M167 80l40 17 15-14 M208 97l10 21 20-9 M218 118v19 M207 137h42v19h-42z M240 43v28 M226 57h28',
  'M50 155l38-118 26 23 31-35 33 41 36-24 38 113 M147 82l-33-22 M147 82l31-16 M147 82l-20 46-29 9 M147 82l33 38 31 8 M136 61h20v21h-20z M98 137l113-9-33-62-64-6z',
  'M40 126h220 M66 126v30 M236 126v30 M150 92v45 M45 112q65-125 164-48 M205 47l4 17-18-2 M189 138l-13-31 25-16 26 20-12 22z M89 44h12v12H89z',
  'M38 146h50l17-10 39 10 35-7 36 7h47 M89 67h106v27H89z M99 94l-19 27 15 24 M121 94l21 20-13 31 M170 94l-12 26 16 20 M190 94l26 19-9 31 M195 67l18-14 15 8v26h-33 M50 43q20-25 40 0t40 0t40 0t40 0t40 0',
];

function ExperimentBlueprint({ index, name }: { index: number; name: string }) {
  return <svg className="preview-blueprint" viewBox="0 0 300 180" role="img" aria-label={`${name}原理示意图`}>
    <g className="blueprint-guides" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="3 6"><path d="M20 20h260v140H20zM150 12v156M12 90h276" /></g>
    <path d={BLUEPRINT_PATHS[index % BLUEPRINT_PATHS.length]} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="miter" strokeLinecap="square" />
  </svg>;
}

export function LabConsoleHub({ onStartExperiment, onOpenBriefing }: LabConsoleHubProps) {
  const save = useSaveStore();
  const [selectedId, setSelectedId] = useState<GameId>(GAME_MODULES[0]!.meta.id);
  const [levelIndex, setLevelIndex] = useState<0 | 1 | 2>(0);
  const [filter, setFilter] = useState<AnchorFilter>('全部');
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetNotice, setResetNotice] = useState('');
  const previewId = useId();
  const confirmationId = useId();
  const visibleModules = GAME_MODULES.filter(({ meta }) => (ANCHOR_GROUPS[filter] as GameId[]).includes(meta.id));
  const selected = GAME_MODULES.find(({ meta }) => meta.id === selectedId) ?? GAME_MODULES[0]!;
  const meta = selected.meta;
  const unlocked = SCIENCE_CODEX.filter(entry => save.unlockedCodex.includes(entry.id)).length;
  const selectGame = (id: GameId) => { setSelectedId(id); setLevelIndex(0); };
  const selectFilter = (next: AnchorFilter) => {
    setFilter(next);
    if (!(ANCHOR_GROUPS[next] as GameId[]).includes(selectedId)) selectGame(ANCHOR_GROUPS[next][0]!);
  };

  return <main className="lab-hub">
    <section className="hub-hero" aria-labelledby="hub-title">
      <div className="hub-heading"><div><p className="ef-eyebrow">EXPERIMENT CONTROL</p><h1 id="hub-title">从杭州出发，<br />探索机器人的行动原理。</h1></div><p className="hub-intro">选择一个实验工位。调整参数、观察变化，在三轮挑战中寻找答案。</p></div>
      <dl className="hub-metrics">
        <div><dt>实验工位</dt><dd className="tabular">{String(GAME_MODULES.length).padStart(2, '0')}</dd></div>
        <div><dt>进阶关卡</dt><dd className="tabular">{GAME_MODULES.reduce((sum, game) => sum + game.meta.levels.length, 0)}</dd></div>
        <div><dt>已获星级</dt><dd className="tabular">{getTotalStars()}<small>/72</small></dd></div>
        <div><dt>已解锁原理</dt><dd className="tabular">{unlocked}<small>/24</small></dd></div>
      </dl>
    </section>
    <section className="anchor-navigation" aria-label="杭州具身科技生态导航">
      <div><p className="ef-eyebrow">HANGZHOU CONNECTIONS</p><strong>杭州具身科技生态</strong><span className="anchor-caption">按主题查看关联实验</span></div>
      <div className="anchor-filters" role="group" aria-label="关联实验筛选">{(Object.keys(ANCHOR_GROUPS) as AnchorFilter[]).map(anchor => <button key={anchor} type="button" className="ef-btn anchor-filter" aria-pressed={filter === anchor} onClick={() => selectFilter(anchor)}>{anchor}</button>)}</div>
    </section>
    <div className="hub-workbench-container">
      <div className="hub-workbench">
        <section className="experiment-records" aria-labelledby="records-title">
          <div className="section-heading"><h2 id="records-title">实验工位</h2><span className="tabular" role="status">{String(visibleModules.length).padStart(2, '0')} / 08</span></div>
          <ol className="record-list">{visibleModules.map(({ meta: item }) => {
            const stars = getGameStars(item.id);
            return <li key={item.id}><button className="ef-record-row experiment-record" type="button" aria-pressed={selectedId === item.id} aria-controls={previewId} onClick={() => selectGame(item.id)}>
              <span className="record-number tabular">No.{item.number}</span>
              <span className="record-copy"><span className="record-en">{item.enTitle}</span><strong className="record-name">{item.name}</strong><span className="record-meta">{item.hangzhouAnchor} │ {item.robotName} │ {item.scienceTopic}</span></span>
              <span className="record-progress"><span className="tabular">{stars}<span aria-hidden="true">★</span><small>/9</small></span><progress value={stars} max={9} aria-label={`${item.name}已获 ${stars} 星，共 9 星`} /></span>
            </button></li>;
          })}</ol>
        </section>
        <section id={previewId} className="ef-board experiment-preview" aria-labelledby={`${previewId}-title`}>
          <div className="preview-tab"><span className="tabular">{meta.code}</span><span>实验预览</span></div>
          <div className="preview-illustration ef-grid-ground"><ExperimentBlueprint index={GAME_MODULES.indexOf(selected)} name={meta.name} /><span className="preview-location">{meta.hangzhouAnchor}</span></div>
          <div className="preview-content"><p className="ef-eyebrow">{meta.enTitle}</p><h2 id={`${previewId}-title`}>{meta.name}</h2><p className="preview-question">{meta.coreQuestion}</p><p className="preview-description">{meta.controlGroupDesc}</p>
            <fieldset className="level-selector"><legend>选择实验关卡</legend>{meta.levels.map((level, index) => <label className="level-option" key={level.code}><input type="radio" name={`${previewId}-level`} value={index} checked={levelIndex === index} onChange={() => setLevelIndex(index as 0 | 1 | 2)} /><span className="level-option-body"><span className="tabular">{level.code}</span><strong>{level.title}</strong><span className="tabular">{save.levels[meta.id]?.[index as 0 | 1 | 2]?.stars ?? 0} / 3 ★</span></span></label>)}</fieldset>
            <div className="preview-actions"><button type="button" className="ef-btn ef-btn-primary" onClick={() => onStartExperiment(meta.id, levelIndex)}>启动实验台 <span aria-hidden="true">↗</span></button><button type="button" className="ef-btn" onClick={() => onOpenBriefing(meta.id, levelIndex)}>实验简报</button></div>
          </div>
        </section>
      </div>
    </div>
    <footer className="hub-footer"><p>进度自动保存在当前浏览器。</p><div className="reset-area">
      {!confirmReset ? <button type="button" className="ef-btn ef-btn-danger reset-button" aria-expanded={false} onClick={() => { setConfirmReset(true); setResetNotice(''); }}>重置全部实验存档</button> : <div className="reset-confirmation" role="group" aria-labelledby={confirmationId} onKeyDown={event => { if (event.key === 'Escape') setConfirmReset(false); }}><p id={confirmationId}>将清除全部星级、图鉴和偏好设置，无法撤销。</p><button type="button" className="ef-btn" autoFocus onClick={() => setConfirmReset(false)}>保留存档</button><button type="button" className="ef-btn ef-btn-danger" onClick={() => { resetAllProgress(); setConfirmReset(false); setResetNotice('全部实验存档已重置。'); }}>确认重置全部实验存档</button></div>}
      <span className="reset-status" role="status">{resetNotice}</span>
    </div></footer>
  </main>;
}

export default LabConsoleHub;
