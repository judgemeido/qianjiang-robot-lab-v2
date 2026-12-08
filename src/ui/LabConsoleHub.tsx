import { useId, useState } from 'react';
import { getSceneUrl } from '../core/asset-loader';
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
      <div className="hub-hero-copy"><p className="ef-eyebrow">EXPERIMENT CONTROL</p><h1 id="hub-title">从杭州出发，<br />探索机器人的行动原理。</h1><p className="hub-intro">选择一个实验工位。调整参数、观察变化，在三轮挑战中寻找答案。</p>
      <dl className="hub-metrics">
        <div><dt>实验工位</dt><dd className="tabular">{String(GAME_MODULES.length).padStart(2, '0')}</dd></div>
        <div><dt>进阶关卡</dt><dd className="tabular">{GAME_MODULES.reduce((sum, game) => sum + game.meta.levels.length, 0)}</dd></div>
        <div><dt>已获星级</dt><dd className="tabular">{getTotalStars()}<small>/72</small></dd></div>
        <div><dt>已解锁原理</dt><dd className="tabular">{unlocked}<small>/24</small></dd></div>
      </dl></div>
      <div className="hub-hero-plate"><div className="hub-hero-hatch ef-hatch" aria-hidden="true" /><div className="hub-hero-visual"><img src={getSceneUrl('hero')} alt="杭州钱塘具身智造实验室 3D 机器人测试台" /><span className="hub-hero-telemetry">HANGZHOU QIANTANG TEST DECK │ 3D PBR BAKED</span></div></div>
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
          <div className="preview-illustration preview-scene-frame"><img className="preview-blueprint" src={getSceneUrl(meta.id)} alt={meta.name} /><span className="preview-index tabular">{meta.code}</span><span className="preview-location">{meta.hangzhouAnchor} │ {meta.robotName}</span></div>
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
