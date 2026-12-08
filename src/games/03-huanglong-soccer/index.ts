import type { GameHostAPI, GameInstance, GameModule, ThemeMode } from '../../core/game-contract';
import { mountHiDPICanvas, createFixedLoop, clamp } from '../../core/canvas-engine';
import { HUANGLONG_SOCCER_META } from './meta';
import { HUANGLONG_LEVELS } from './levels';
import { createSimulation, stepSimulation } from './simulation';
import { renderSoccer } from './renderer';

export const huanglongSoccerGame: GameModule = {
  meta: HUANGLONG_SOCCER_META,
  mount(hostEl: HTMLElement, api: GameHostAPI): GameInstance {
    const surface = mountHiDPICanvas(hostEl);
    let level = clamp(api.getLevel(), 0, 2), theme: ThemeMode = api.getTheme(), overlay = api.isPhysicsOverlay();
    let state = createSimulation(level), completed = false, auto = false, lead = 0, repulsion = 0, fsm = false, magnus = false;
    let charging = false, kickQueued = false, aim = { x: 1, y: .5 }, passQueued = false, spin = 0;
    const keys = new Set<string>();
    const defaults = () => { const d = HUANGLONG_LEVELS[level].defaults; lead = d.leadPredict; repulsion = d.apfRepulsion; fsm = d.fsmCoop; magnus = d.magnusComp; spin = 0; };
    const publish = () => {
      const spec = HUANGLONG_LEVELS[level]; api.setObjective(spec.goal);
      api.setTelemetry([{id:'score',label:'比分',enLabel:'SCORE',value:'0 : 0'},{id:'time',label:'剩余时间',enLabel:'TIME',value:`${state.time}s`},{id:'passRate',label:'传球完成率',enLabel:'PASS RATE',value:'0%',ratio:0},{id:'collisions',label:'拥挤碰撞',enLabel:'CLUMPS',value:'0'},{id:'magnusGoals',label:'弧线进球',enLabel:'MAGNUS GOALS',value:'0'}]);
      api.setControlToggles([{id:'fsm',label:'队员分工',enLabel:'ROLE COORDINATION',active:fsm,description:'按球权分配进攻、接应与守门位置。'},{id:'magnus',label:'门将旋转补偿',enLabel:'SPIN COMPENSATION',active:magnus,description:'预测旋转来球的弯曲轨迹。'}],(id,v)=>{if(id==='fsm')fsm=v;if(id==='magnus')magnus=v});
      api.setParamSliders([{id:'lead',label:'传球提前量',enLabel:'PASS LEAD',min:0,max:1.5,step:.05,value:lead,unit:'s'},{id:'repulsion',label:'避让强度',enLabel:'REPULSION',min:.2,max:2,step:.05,value:repulsion,unit:'×'}],(id,v)=>{if(id==='lead')lead=v;if(id==='repulsion')repulsion=v});
      api.setQuickActions([{id:'autopilot',label:'托管巡航',hotkey:'T',active:auto},{id:'pass',label:'呼叫直塞',hotkey:'F'},{id:'overlay',label:'显示球路',hotkey:'V',active:overlay}],id=>{if(id==='autopilot')auto=!auto;if(id==='pass')passQueued=true;if(id==='overlay')overlay=!overlay;publishActions()});
    };
    const publishActions=()=>api.setQuickActions([{id:'autopilot',label:'托管巡航',hotkey:'T',active:auto},{id:'pass',label:'呼叫直塞',hotkey:'F'},{id:'overlay',label:'显示球路',hotkey:'V',active:overlay}],id=>{if(id==='autopilot')auto=!auto;if(id==='pass')passQueued=true;if(id==='overlay')overlay=!overlay;publishActions()});
    defaults(); publish();
    const point=(e:PointerEvent)=>{const r=surface.canvas.getBoundingClientRect();aim={x:clamp((e.clientX-r.left)/(r.width*.86)-.07/.86,0,1),y:clamp((e.clientY-r.top)/(r.height*.75)-.14/.75,0,1)}};
    const down=(e:PointerEvent)=>{point(e);charging=true;surface.canvas.setPointerCapture(e.pointerId)};
    const up=(e:PointerEvent)=>{point(e);charging=false;kickQueued=true};
    const cancel=()=>{charging=false;kickQueued=false};
    const keydown=(e:KeyboardEvent)=>{const k=e.key.toLowerCase();keys.add(k);if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();if(k==='t'){auto=!auto;publishActions()}if(k==='f')passQueued=true;if(k==='q')spin=clamp(spin-.25,-1,1);if(k==='e')spin=clamp(spin+.25,-1,1);if(k==='r'){state=createSimulation(level);completed=false;defaults();spin=0;publish()}if(k===' ')charging=true};
    const keyup=(e:KeyboardEvent)=>{const k=e.key.toLowerCase();keys.delete(k);if(k===' '){charging=false;kickQueued=true}};
    surface.canvas.addEventListener('pointermove',point);surface.canvas.addEventListener('pointerdown',down);surface.canvas.addEventListener('pointerup',up);surface.canvas.addEventListener('pointercancel',cancel);window.addEventListener('keydown',keydown);window.addEventListener('keyup',keyup);
    const finish=()=>{if(!state.done||completed)return;completed=true;const cfg=HUANGLONG_LEVELS[level],rate=state.passCompletions/Math.max(1,state.passAttempts)*100;const stars=(state.won?(state.score[0]-state.score[1]>=2||state.magnusGoals>=1?3:rate>=60?2:1):0) as 0|1|2|3;api.unlockCodex(cfg.codexId);api.completeExperiment({levelIndex:level,passed:state.won,stars,score:state.score[0]*100+Math.round(rate),headline:state.won?'比赛胜利':'比赛结束',summary:`比分 ${state.score[0]} : ${state.score[1]}，传球完成率 ${rate.toFixed(0)}%。`,metrics:[{label:'传球完成率',value:`${rate.toFixed(0)}%`},{label:'拥挤碰撞',value:String(state.clumpCollisions)},{label:'弧线进球',value:String(state.magnusGoals)}],insightCard:cfg.insightCard})};
    const loop=createFixedLoop(dt=>{if(api.isPaused())return;stepSimulation(state,{leadPredict:lead,apfRepulsion:repulsion,fsmCoop:fsm,magnusComp:magnus,level,autoPilot:auto},dt,{keys,aim,kick:kickQueued,charging,pass:passQueued,autoPilot:auto,aimSpin:spin});kickQueued=false;passQueued=false;for(const ev of state.events){if(ev==='kick')api.audio.impact(.7);else if(ev==='bounce')api.audio.bounce(.5);else if(ev==='save'){api.audio.parry(true);api.pushNotice('门将完成扑救','save')}else if(ev==='goal_blue'){api.audio.success();api.pushNotice('黄龙队进球','goal')}else if(ev==='goal_red'){api.audio.warn();api.pushNotice('对手进球','goal')}else if(ev==='pass_ok')api.audio.click();else if(ev==='clump')api.audio.warn()}const rate=state.passCompletions/Math.max(1,state.passAttempts)*100;api.updateTelemetry('score',{value:`${state.score[0]} : ${state.score[1]}`});api.updateTelemetry('time',{value:`${Math.ceil(state.time)}s`});api.updateTelemetry('passRate',{value:`${rate.toFixed(0)}%`,ratio:rate/100});api.updateTelemetry('collisions',{value:String(state.clumpCollisions)});api.updateTelemetry('magnusGoals',{value:String(state.magnusGoals)});finish()},()=>renderSoccer(surface.ctx,surface.width,surface.height,state,theme,overlay,aim,state.charge,auto));
    return {destroy(){loop.destroy();surface.canvas.removeEventListener('pointermove',point);surface.canvas.removeEventListener('pointerdown',down);surface.canvas.removeEventListener('pointerup',up);surface.canvas.removeEventListener('pointercancel',cancel);surface.destroy();window.removeEventListener('keydown',keydown);window.removeEventListener('keyup',keyup)},setLevel(n){level=clamp(n,0,2);state=createSimulation(level);completed=false;defaults();publish()},restart(){state=createSimulation(level);completed=false;defaults();publish()},setPaused(v){loop.pause(v)},setPhysicsOverlay(v){overlay=v;publishActions()},setTheme(v){theme=v}};
  }
};
