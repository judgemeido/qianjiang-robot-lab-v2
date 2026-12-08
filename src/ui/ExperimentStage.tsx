import { useCallback, useEffect, useRef, useState } from 'react';
import type { ActionButtonSpec, ControlToggleSpec, ExperimentResult, GameHostAPI, GameInstance, GameModule, ParamSliderSpec, TelemetryMetric } from '../core/game-contract';
import type { AudioSynthAPI } from '../core/game-contract';
import { recordExperimentResult, unlockCodex as saveUnlockCodex, useSaveStore } from '../core/save-store';
import { LabReportModal } from './LabReportModal';

interface ExperimentStageProps {
  module: GameModule;
  initialLevel: 0 | 1 | 2;
  audio: AudioSynthAPI;
  modalOpen?: boolean;
  onLevelChange: (level: 0 | 1 | 2) => void;
  onOpenBriefing: () => void;
  onOpenCodex: (entryId?: string) => void;
  onBack: () => void;
}

export function ExperimentStage({ module, initialLevel, audio, modalOpen = false, onLevelChange, onOpenBriefing, onOpenCodex, onBack }: ExperimentStageProps) {
  const save = useSaveStore();
  const hostRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<GameInstance | null>(null);
  const telemetryRef = useRef<TelemetryMetric[]>([]);
  const telemetryFrameRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const noticeIdRef = useRef(0);
  const pausedRef = useRef(false);
  const overlayRef = useRef(false);
  const levelRef = useRef(initialLevel);
  const [objective, setObjective] = useState(module.meta.coreQuestion);
  const [metrics, setMetrics] = useState<TelemetryMetric[]>([]);
  const [toggles, setToggles] = useState<ControlToggleSpec[]>([]);
  const [sliders, setSliders] = useState<ParamSliderSpec[]>([]);
  const [actions, setActions] = useState<ActionButtonSpec[]>([]);
  const [toggleHandler, setToggleHandler] = useState<((id: string, active: boolean) => void) | null>(null);
  const [sliderHandler, setSliderHandler] = useState<((id: string, value: number) => void) | null>(null);
  const [actionHandler, setActionHandler] = useState<((id: string) => void) | null>(null);
  const [paused, setPaused] = useState(false);
  const [overlay, setOverlay] = useState(false);
  const [deckOpen, setDeckOpen] = useState(true);
  const [notice, setNotice] = useState<{ id: number; text: string; tag?: string } | null>(null);
  const [report, setReport] = useState<ExperimentResult | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const level = initialLevel;
  pausedRef.current = paused;
  overlayRef.current = overlay;
  levelRef.current = level;

  const queueTelemetry = useCallback((next: TelemetryMetric[]) => {
    telemetryRef.current = next;
    if (telemetryFrameRef.current !== null) return;
    telemetryFrameRef.current = window.requestAnimationFrame(() => {
      telemetryFrameRef.current = null;
      setMetrics(previous => {
        const candidate = telemetryRef.current;
        if (previous.length === candidate.length && previous.every((item, index) => {
          const nextItem = candidate[index];
          return nextItem && item.id === nextItem.id && item.label === nextItem.label && item.enLabel === nextItem.enLabel && item.value === nextItem.value && item.unit === nextItem.unit && item.ratio === nextItem.ratio && item.status === nextItem.status;
        })) return previous;
        return candidate;
      });
    });
  }, []);

  const showNotice = useCallback((text: string, tag?: string) => {
    const id = ++noticeIdRef.current;
    setNotice({ id, text, tag });
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(current => current?.id === id ? null : current), 3200);
  }, []);

  useEffect(() => {
    const hostEl = hostRef.current;
    if (!hostEl) return;
    let currentMetrics: TelemetryMetric[] = [];
    let nextToggles: ControlToggleSpec[] = [];
    let nextSliders: ParamSliderSpec[] = [];
    let nextActions: ActionButtonSpec[] = [];
    let currentToggleHandler: (id: string, active: boolean) => void = () => {};
    let currentSliderHandler: (id: string, value: number) => void = () => {};
    let currentActionHandler: (id: string) => void = () => {};
    telemetryRef.current = [];
    setMetrics([]);
    setObjective(module.meta.coreQuestion);
    setPaused(false);
    setOverlay(false);
    const api: GameHostAPI = {
      getTheme: () => save.theme,
      getLevel: () => levelRef.current,
      isPaused: () => pausedRef.current,
      isPhysicsOverlay: () => overlayRef.current,
      audio,
      setObjective,
      setTelemetry: value => { currentMetrics = value.map(item => ({ ...item })); queueTelemetry(currentMetrics); },
      updateTelemetry: (id, patch) => { currentMetrics = currentMetrics.map(item => item.id === id ? { ...item, ...patch } : item); queueTelemetry(currentMetrics); },
      setControlToggles: (value, handler) => { nextToggles = value.map(item => ({ ...item })); currentToggleHandler = handler; setToggles(nextToggles); setToggleHandler(() => currentToggleHandler); },
      setParamSliders: (value, handler) => { nextSliders = value.map(item => ({ ...item })); currentSliderHandler = handler; setSliders(nextSliders); setSliderHandler(() => currentSliderHandler); },
      setQuickActions: (value, handler) => { nextActions = value.map(item => ({ ...item })); currentActionHandler = handler; setActions(nextActions); setActionHandler(() => currentActionHandler); },
      pushNotice: showNotice,
      completeExperiment: result => { recordExperimentResult(module.meta.id, result); setReport(result); setReportOpen(true); },
      unlockCodex: id => { saveUnlockCodex(id); onOpenCodex(id); },
      openCodex: id => onOpenCodex(id),
    };
    try {
      const instance = module.mount(hostEl, api);
      instanceRef.current = instance;
      instance.setLevel(levelRef.current);
      instance.setTheme(save.theme);
      instance.setPaused(pausedRef.current);
      instance.setPhysicsOverlay(overlayRef.current);
    } catch {
      showNotice('实验模块暂时无法启动。');
    }
    return () => {
      instanceRef.current?.destroy();
      instanceRef.current = null;
      if (telemetryFrameRef.current !== null) window.cancelAnimationFrame(telemetryFrameRef.current);
      telemetryFrameRef.current = null;
    };
  // Instance lifecycle follows module identity; live values are pushed by separate effects.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [module, queueTelemetry, showNotice]);

  useEffect(() => { instanceRef.current?.setLevel(level); }, [level, module]);
  useEffect(() => { instanceRef.current?.setTheme(save.theme); }, [save.theme]);
  useEffect(() => { audio.setMuted(save.muted); }, [audio, save.muted]);
  useEffect(() => { instanceRef.current?.setPaused(paused); }, [paused]);
  useEffect(() => { instanceRef.current?.setPhysicsOverlay(overlay); }, [overlay]);
  useEffect(() => () => {
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    if (telemetryFrameRef.current !== null) window.cancelAnimationFrame(telemetryFrameRef.current);
  }, []);

  const togglePaused = useCallback(() => setPaused(value => !value), []);
  const toggleOverlay = useCallback(() => setOverlay(value => !value), []);
  const restart = useCallback(() => { instanceRef.current?.restart(); setPaused(false); }, []);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (modalOpen || reportOpen || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(target.tagName))) return;
      if (event.key.toLowerCase() === 'v') toggleOverlay();
      else if (event.key.toLowerCase() === 'k') setDeckOpen(value => !value);
      else if (event.key.toLowerCase() === 'p') togglePaused();
      else if (event.key.toLowerCase() === 'r') restart();
      else if (event.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [modalOpen, reportOpen, onBack, restart, toggleOverlay, togglePaused]);

  const selectLevel = (value: string) => onLevelChange(Math.max(0, Math.min(2, Number(value))) as 0 | 1 | 2);
  const changeSlider = (spec: ParamSliderSpec, value: number) => { setSliders(items => items.map(item => item.id === spec.id ? { ...item, value } : item)); sliderHandler?.(spec.id, value); };
  const closeReport = () => setReportOpen(false);

  return <main className="experiment-stage">
    <header className="stage-header">
      <div><h1 className="stage-title">{module.meta.name}</h1><p className="stage-objective">{objective}</p></div>
      <div className="stage-header-controls">
        <div className="stage-toolbar" role="toolbar" aria-label="实验控制">
          <button className="ef-btn" type="button" onClick={onOpenBriefing}>实验简报</button>
          <button className="ef-btn" type="button" onClick={togglePaused}>{paused ? '继续' : '暂停'} <kbd>P</kbd></button>
          <button className="ef-btn" type="button" onClick={restart}>重新开始 <kbd>R</kbd></button>
          <button className="ef-btn" type="button" aria-pressed={overlay} onClick={toggleOverlay}>物理辅助 <kbd>V</kbd></button>
          <button className="ef-btn" type="button" aria-expanded={deckOpen} onClick={() => setDeckOpen(value => !value)}>控制面板 <kbd>K</kbd></button>
        </div>
        <div className="stage-levels" role="group" aria-label="选择实验关卡">{module.meta.levels.map((item, index) => <button className="ef-btn" type="button" key={item.code} aria-pressed={level === index} onClick={() => selectLevel(String(index))}><span className="tabular">{String(index + 1).padStart(2, '0')}</span><span className="sr-only"> {item.title}</span></button>)}</div>
      </div>
    </header>
    <dl className="telemetry-strip" aria-label="实时数据" aria-live="off">{metrics.map(metric => { const hasUnit = Boolean(metric.unit && metric.value.trimEnd().toLocaleLowerCase().endsWith(metric.unit.trim().toLocaleLowerCase())); return <div key={metric.id} className="telemetry-metric" data-status={metric.status ?? 'normal'}><dt>{metric.enLabel} · {metric.label}</dt><dd>{metric.value}{metric.unit && !hasUnit && <small>{metric.unit}</small>}</dd></div>; })}</dl>
    <div className="stage-workspace" data-deck={deckOpen ? 'open' : 'closed'}>
      <div className="stage-viewport" ref={hostRef} aria-label={`${module.meta.name}实验画布`} />
      {deckOpen && <aside className="stage-controls" aria-label="实验控制面板">
        <p className="ef-eyebrow">实验原理</p><p>{module.meta.scienceTopic}</p><p>{module.meta.controlGroupDesc}</p>
        {toggles.length > 0 && <section className="control-section"><h3>算法控制组</h3>{toggles.map(toggle => { const hintId = `hint-${module.meta.id}-${toggle.id}`; return <div className="control-toggle-row" key={toggle.id}><label className="control-toggle"><input type="checkbox" checked={toggle.active} onChange={event => { const active = event.target.checked; setToggles(items => items.map(item => item.id === toggle.id ? { ...item, active } : item)); toggleHandler?.(toggle.id, active); }} /><span>{toggle.label}<small>{toggle.description}</small></span></label><button className="ef-chip" type="button" popoverTarget={hintId} aria-label={`${toggle.label}说明`}>说明</button>{toggle.badge && <span className="control-badge">{toggle.badge}</span>}<span id={hintId} className="ef-popover" popover="hint">{toggle.description}</span></div>; })}</section>}
        {sliders.length > 0 && <section className="control-section"><h3>实时参数</h3>{sliders.map(slider => <label className="param-fader" key={slider.id}><span className="fader-label"><span>{slider.label}</span><output>{slider.value}{slider.unit}</output></span><input type="range" min={slider.min} max={slider.max} step={slider.step} value={slider.value} aria-label={slider.label} onChange={event => changeSlider(slider, Number(event.target.value))} />{slider.hint && <small className="fader-hint">{slider.hint}</small>}</label>)}</section>}
        {actions.length > 0 && <section className="control-section"><h3>快捷操作</h3><div className="stage-actions">{actions.map(action => <button key={action.id} type="button" className={`ef-btn${action.primary ? ' ef-btn-primary' : ''}`} aria-pressed={action.active} onClick={() => actionHandler?.(action.id)}>{action.label}{action.hotkey && <kbd>{action.hotkey}</kbd>}</button>)}</div></section>}
        <section className="control-section"><h3>本关目标</h3><p>{module.meta.levels[level].goal}</p><p className="fader-hint">{module.meta.controlsHint}</p></section>
      </aside>}
    </div>
    {notice && <div key={notice.id} className="stage-toast" role="status"><strong>{notice.tag && `${notice.tag} · `}</strong>{notice.text}</div>}
    <LabReportModal open={reportOpen} module={module} levelIndex={level} result={report} onRetry={() => { closeReport(); restart(); }} onNextLevel={() => { closeReport(); selectLevel(String(Math.min(2, level + 1))); }} onBackToHub={() => { closeReport(); onBack(); }} onOpenCodexEntry={id => { closeReport(); onOpenCodex(id); }} onClose={closeReport} />
  </main>;
}

export default ExperimentStage;
