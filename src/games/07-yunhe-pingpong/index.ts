import type { GameHostAPI, GameInstance, GameModule, ThemeMode } from '../../core/game-contract';
import { mountHiDPICanvas, createFixedLoop, clamp } from '../../core/canvas-engine';
import { yunhePingpongMeta } from './meta';
import { YUNHE_LEVELS } from './levels';
import { createPingpongState, stepPingpong, type PaddlePitch } from './simulation';
import { renderPingpong } from './renderer';

export const yunhePingpongGame: GameModule = {
  meta: yunhePingpongMeta,
  mount(hostEl: HTMLElement, api: GameHostAPI): GameInstance {
    const surface = mountHiDPICanvas(hostEl);
    let level = clamp(api.getLevel(), 0, 2), theme: ThemeMode = api.getTheme(), overlay = api.isPhysicsOverlay();
    let state = createPingpongState(level), fps = 120, trust = 0.65, ekf = true;
    let autoPitch = Boolean(YUNHE_LEVELS[level].autoPitchDefault), strike = false, completed = false;
    const keys = new Set<string>(); let pointer = { x: 0.5, y: 0.55 };
    const refreshActions = () => api.setQuickActions([
      { id: 'pitch_press', label: '压拍', hotkey: '1', active: state.paddlePitch === 0 },
      { id: 'pitch_flat', label: '平拍', hotkey: '2', active: state.paddlePitch === 1 },
      { id: 'pitch_lift', label: '挑拍', hotkey: '3', active: state.paddlePitch === 2 },
      { id: 'serve', label: '重新发球', hotkey: 'R' },
    ], id => { if (id === 'pitch_press') state.paddlePitch = 0; if (id === 'pitch_flat') state.paddlePitch = 1; if (id === 'pitch_lift') state.paddlePitch = 2; if (id === 'serve') state.serveTimer = 0; refreshActions(); });
    const toggles = () => api.setControlToggles([
      { id: 'ekf_enabled', label: 'EKF 轨迹预测', enLabel: 'EKF', active: ekf, description: '融合球体运动模型与带噪视觉观测。' },
      { id: 'auto_pitch', label: '自旋倾角辅助', enLabel: 'SPIN ASSIST', active: autoPitch, description: '依据来球旋转自动推荐并辅助拍面倾角。' },
    ], (id, value) => { if (id === 'ekf_enabled') ekf = value; if (id === 'auto_pitch') autoPitch = value; });
    const sliders = () => api.setParamSliders([
      { id: 'camera_fps', label: '视觉采样帧率', enLabel: 'CAMERA FPS', min: 30, max: 300, step: 30, value: fps, unit: 'fps' },
      { id: 'ekf_trust', label: 'EKF 模型置信权重', enLabel: 'MODEL TRUST', min: 0.1, max: 0.95, step: 0.05, value: trust, unit: 'w' },
    ], (id, value) => { if (id === 'camera_fps') fps = value; if (id === 'ekf_trust') trust = value; });
    const publishTelemetry = () => api.setTelemetry([{ id: 'score', label: '比分', enLabel: 'SCORE', value: '0 : 0' }, { id: 'error', label: '预测误差', enLabel: 'EKF ERROR', value: '—', unit: 'cm' }, { id: 'sigma', label: '奇异值', enLabel: 'SIGMA MIN', value: '0.550' }, { id: 'spin', label: '自旋补偿', enLabel: 'SPIN READS', value: '0' }]);
    const reset = (next = level) => { level = clamp(next, 0, 2); state = createPingpongState(level); completed = false; autoPitch = Boolean(YUNHE_LEVELS[level].autoPitchDefault); api.setObjective(YUNHE_LEVELS[level].goal); toggles(); refreshActions(); };
    const finish = () => { if (!state.done || completed) return; completed = true; const spec = YUNHE_LEVELS[level], errorCm = state.avgErrorCm; const stars = (state.won ? (state.singularityHits > 0 || errorCm < 8 ? 3 : 2) : 0) as 0 | 1 | 2 | 3; api.unlockCodex(spec.codexId); api.completeExperiment({ levelIndex: level, passed: state.won, stars, score: state.score[0], headline: state.won ? '实验通过' : '实验结束', summary: '比分 ' + state.score[0] + ' : ' + state.score[1] + '；平均预测误差 ' + errorCm.toFixed(1) + ' cm。', metrics: [{ label: 'EKF 平均预测误差', value: errorCm.toFixed(1) + ' cm' }, { label: '自旋补偿次数', value: String(state.spinCompensations) }, { label: '奇异区得分', value: String(state.singularityHits) }], insightCard: spec.insightCard }); };
    toggles(); sliders(); refreshActions(); publishTelemetry(); api.setObjective(YUNHE_LEVELS[level].goal);
    const onKeyDown = (e: KeyboardEvent) => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault(); keys.add(k);  if (k === '1') state.paddlePitch = 0; if (k === '2') state.paddlePitch = 1; if (k === '3') state.paddlePitch = 2; if (k === 'q' || k === 'e') state.paddlePitch = clamp(state.paddlePitch + (k === 'q' ? -1 : 1), 0, 2) as PaddlePitch; if (['1','2','3','q','e'].includes(k)) refreshActions(); if (k === 'r') reset(); if (k === ' ') strike = true; };
    const onKeyUp = (e: KeyboardEvent) => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; keys.delete(k); if (k === ' ') strike = false; };
    const move = (e: PointerEvent) => { const r = surface.canvas.getBoundingClientRect(); pointer = { x: clamp((e.clientX-r.left)/r.width,0,1), y: clamp((e.clientY-r.top)/r.height,0,1) }; state.paddleX = clamp((pointer.x-.5)*1.64,-.82,.82); state.paddleY = clamp(.68+(pointer.y-.55)*1.45,.68,1.42); };
    const down = (e: PointerEvent) => { move(e); strike = true; surface.canvas.setPointerCapture(e.pointerId); }; const up = () => { strike = false; };
    const wheel = (e: WheelEvent) => { e.preventDefault(); state.paddlePitch = clamp(state.paddlePitch + (e.deltaY > 0 ? 1 : -1),0,2) as PaddlePitch; refreshActions(); };
    window.addEventListener('keydown',onKeyDown); window.addEventListener('keyup',onKeyUp); surface.canvas.addEventListener('pointermove',move); surface.canvas.addEventListener('pointerdown',down); surface.canvas.addEventListener('pointerup',up); surface.canvas.addEventListener('pointercancel',up); surface.canvas.addEventListener('wheel',wheel,{passive:false});
    const loop = createFixedLoop(dt => { if (api.isPaused()) return; const left=keys.has('a')||keys.has('ArrowLeft'), right=keys.has('d')||keys.has('ArrowRight'), upKey=keys.has('w')||keys.has('ArrowUp'), downKey=keys.has('s')||keys.has('ArrowDown'); state.paddleX=clamp(state.paddleX+(Number(right)-Number(left))*1.6*dt,-.82,.82); state.paddleY=clamp(state.paddleY+(Number(downKey)-Number(upKey))*1.1*dt,.68,1.42); stepPingpong(state,{fps,trust,ekf,autoPitch,level,strike,pointerX:pointer.x},dt);
      for (const ev of state.events) { if (ev==='bounce') api.audio.bounce(); else if (ev==='hit_perfect') api.audio.parry(true); else if (ev==='hit_mismatch') api.audio.impact(.6); else if (ev==='singularity') { api.audio.success(); api.pushNotice('命中胸前交叉奇异区！σmin(J) 骤降','SINGULARITY'); } else if (ev==='net'||ev==='out') api.audio.warn(); else if (ev==='point_win') api.audio.parry(false); }
      finish(); api.updateTelemetry('score',{value:state.score[0]+' : '+state.score[1]}); api.updateTelemetry('error',{value:state.avgErrorCm.toFixed(1)}); api.updateTelemetry('sigma',{value:state.sigmaMin.toFixed(3)}); api.updateTelemetry('spin',{value:String(state.spinCompensations)});
    }, () => renderPingpong(surface.ctx,surface.width,surface.height,state,theme,overlay,fps,ekf));
    return { destroy() { loop.destroy(); surface.destroy(); window.removeEventListener('keydown',onKeyDown); window.removeEventListener('keyup',onKeyUp); surface.canvas.removeEventListener('pointermove',move); surface.canvas.removeEventListener('pointerdown',down); surface.canvas.removeEventListener('pointerup',up); surface.canvas.removeEventListener('pointercancel',up); surface.canvas.removeEventListener('wheel',wheel); }, setLevel(v) { reset(v); }, restart() { reset(); }, setPaused(v) { loop.pause(v); }, setPhysicsOverlay(v) { overlay=v; }, setTheme(v) { theme=v; } };
  },
};
