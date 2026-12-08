import type { ExperimentResult, GameHostAPI, GameInstance, GameModule, ThemeMode } from '../../core/game-contract';
import { clamp, createFixedLoop, mountHiDPICanvas } from '../../core/canvas-engine';
import { hubinGuidedogMeta } from './meta';
import { HUBIN_LEVELS } from './levels';
import { createHubinSimulation, stepHubin } from './simulation';
import type { Sensors } from './simulation';
import { renderHubin } from './renderer';

export const hubinGuidedogGame: GameModule = {
  meta: hubinGuidedogMeta,
  mount(hostEl: HTMLElement, api: GameHostAPI): GameInstance {
    const surface = mountHiDPICanvas(hostEl);
    let level = clamp(api.getLevel(), 0, 2);
    let theme: ThemeMode = api.getTheme();
    let overlay = api.isPhysicsOverlay();
    let state = createHubinSimulation(level);
    let sensors: Sensors = { rgb: true, lidar: level > 0, sonar: level > 0, admittance: true };
    let compliance = 0.72;
    let reported = false;
    let lastNotice = '';
    let noticeCooldown = 0;
    let quickSit = false;
    let quickBlock = false;
    const keys = new Set<string>();

    const reset = () => {
      state = createHubinSimulation(level);
      state.compliance = compliance;
      quickSit = false;
      quickBlock = false;
      keys.clear();
      reported = false;
      lastNotice = '';
      noticeCooldown = 0;
    };

    const refresh = () => {
      api.setControlToggles([
        { id: 'sensor_rgb', label: '视觉摄像头（RGB）', enLabel: 'RGB CAMERA', active: sensors.rgb, description: '识别信号灯与黄色盲道；雨水反光会干扰画面。' },
        { id: 'sensor_lidar', label: '2D 激光雷达（LiDAR）', enLabel: '2D LIDAR', active: sensors.lidar, description: '雨天也能测距并更新栅格地图，但激光会穿过玻璃。' },
        { id: 'sensor_sonar', label: '近距超声波', enLabel: 'ULTRASONIC', active: sensors.sonar, description: '近距离发现玻璃隔栏，补充其他传感器的盲区。' },
        { id: 'admittance_ctrl', label: '柔顺牵引', enLabel: 'SOFT LEASH', active: sensors.admittance, description: '让行人平稳跟随导盲犬的转向与停步。' },
      ], (id, active) => {
        if (id === 'sensor_rgb') sensors.rgb = active;
        if (id === 'sensor_lidar') sensors.lidar = active;
        if (id === 'sensor_sonar') sensors.sonar = active;
        if (id === 'admittance_ctrl') sensors.admittance = active;
        api.audio.switch();
        refresh();
      });
      api.setParamSliders([
        { id: 'leash_compliance', label: '牵引柔顺度', enLabel: 'LEASH COMPLIANCE', min: 0.2, max: 1, step: 0.05, value: compliance, unit: '×', hint: '数值越高，牵引越柔和。' },
      ], (_id, value) => {
        compliance = value;
        state.compliance = value;
      });
      api.setQuickActions([
        { id: 'sit', label: '停步', hotkey: 'Space', primary: true, active: state.sit || quickSit },
        { id: 'block', label: '护行', hotkey: 'Shift', active: state.block || quickBlock },
        { id: 'restart', label: '重新开始', hotkey: 'R' },
        { id: 'rgb', label: '切换摄像头', hotkey: '1', active: sensors.rgb },
        { id: 'lidar', label: '切换激光雷达', hotkey: '2', active: sensors.lidar },
        { id: 'sonar', label: '切换超声波', hotkey: '3', active: sensors.sonar },
      ], (id) => {
        if (id === 'sit') quickSit = !quickSit;
        else if (id === 'block') quickBlock = !quickBlock;
        else if (id === 'restart') reset();
        else if (id === 'rgb' || id === 'lidar' || id === 'sonar') {
          if (id === 'rgb') sensors.rgb = !sensors.rgb;
          if (id === 'lidar') sensors.lidar = !sensors.lidar;
          if (id === 'sonar') sensors.sonar = !sensors.sonar;
        }
        api.audio.switch();
        refresh();
      });
    };

    const publish = () => {
      const config = HUBIN_LEVELS[level];
      api.setObjective(config.goal);
      api.setTelemetry([
        { id: 'battery', label: '剩余电量', enLabel: 'BATTERY', value: `${Math.round(state.battery)}%`, ratio: clamp(state.battery / config.battery, 0, 1), status: state.battery < 25 ? 'warn' : 'normal' },
        { id: 'power', label: '传感器功耗', enLabel: 'ACTIVE POWER', value: ((sensors.rgb ? 3.4 : 0) + (sensors.lidar ? 7.1 : 0) + (sensors.sonar ? 2.3 : 0) + (sensors.admittance ? 2 : 0)).toFixed(1), unit: 'W' },
        { id: 'force', label: '牵引力', enLabel: 'LEASH FORCE', value: state.force.toFixed(1), unit: 'N', status: state.force > 25 ? 'warn' : 'normal' },
        { id: 'comfort', label: '行人舒适度', enLabel: 'COMFORT', value: `${Math.round(state.comfort)}%`, ratio: state.comfort / 100, status: state.comfort < 35 ? 'warn' : 'normal' },
        { id: 'progress', label: '前进距离', enLabel: 'DISTANCE', value: `${Math.round(state.distance)} / ${config.length}`, unit: 'm', ratio: state.distance / config.length },
        { id: 'hazards', label: '安全避让', enLabel: 'HAZARDS', value: String(state.hazardsAvoided) },
      ]);
    };

    const notifyEvents = () => {
      noticeCooldown = Math.max(0, noticeCooldown - 1 / 60);
      const event = state.event;
      if (!event || !state.eventTime || event === lastNotice || noticeCooldown > 0) return;
      const important = event.startsWith('盲区诊断') || event.startsWith('红灯') || event.startsWith('护行');
      if (!important) return;
      const tag = event.startsWith('盲区') ? 'blind-zone' : event.startsWith('红灯') ? 'red-light' : 'body-block';
      api.pushNotice(event, tag);
      if (event.startsWith('护行')) api.audio.parry(true);
      else api.audio.warn();
      lastNotice = event;
      noticeCooldown = 1.1;
    };

    const finish = () => {
      if (reported || !state.done) return;
      reported = true;
      const config = HUBIN_LEVELS[level];
      const passed = state.passed;
      const stars = (passed ? (state.comfort >= 85 && state.battery > 35 ? 3 : state.comfort >= 60 ? 2 : 1) : 0) as 0 | 1 | 2 | 3;
      const result: ExperimentResult = {
        levelIndex: level,
        passed,
        stars,
        score: Math.round(state.comfort + state.hazardsAvoided * 12 + state.battery * 0.25),
        headline: passed ? '安全抵达西湖站点' : '领航中止',
        summary: `行人舒适度 ${Math.round(state.comfort)}%，峰值牵引力 ${state.peakForce.toFixed(1)} N，安全避让 ${state.hazardsAvoided} 次。`,
        metrics: [
          { label: '剩余电量', value: `${Math.round(state.battery)}%` },
          { label: '行人舒适度', value: `${Math.round(state.comfort)}%` },
          { label: '峰值牵引力', value: `${state.peakForce.toFixed(1)} N` },
          { label: '安全避让', value: String(state.hazardsAvoided) },
        ],
        insightCard: {
          ...config.insightCard,
          whatYouObserved: `${config.insightCard.whatYouObserved} 行人舒适度 ${Math.round(state.comfort)}%，峰值牵引力 ${state.peakForce.toFixed(1)} N。`,
        },
      };
      api.unlockCodex(config.codexId);
      api.completeExperiment(result);
      api.audio.success();
    };

    const handleKey = (event: KeyboardEvent, pressed: boolean) => {
      const value = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
      if (pressed) {
        if (keys.has(value)) return;
        keys.add(value);
        
        if (value === 'r') reset();
        if (value === ' ') state.sit = true;
        if (value === 'shift') state.block = true;
        if (value === '1' || value === '2' || value === '3') {
          const id = value === '1' ? 'rgb' : value === '2' ? 'lidar' : 'sonar';
          if (id === 'rgb') sensors.rgb = !sensors.rgb;
          if (id === 'lidar') sensors.lidar = !sensors.lidar;
          if (id === 'sonar') sensors.sonar = !sensors.sonar;
          api.audio.switch();
        }
        if (value === ' ' || value === 'shift') api.audio.switch();
        refresh();
      } else {
        keys.delete(value);
        if (value === ' ') state.sit = quickSit;
        if (value === 'shift') state.block = quickBlock;
        refresh();
      }
    };
    const onKeyDown = (event: KeyboardEvent) => handleKey(event, true);
    const onKeyUp = (event: KeyboardEvent) => handleKey(event, false);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    refresh();
    publish();

    const loop = createFixedLoop((dt) => {
      if (api.isPaused()) return;
      state.sit = keys.has(' ') || quickSit;
      state.block = keys.has('shift') || quickBlock;
      stepHubin(state, sensors, {
        up: keys.has('w') || keys.has('ArrowUp'),
        down: keys.has('s') || keys.has('ArrowDown'),
        left: keys.has('a') || keys.has('ArrowLeft'),
        right: keys.has('d') || keys.has('ArrowRight'),
        sit: state.sit,
        block: state.block,
      }, dt);
      notifyEvents();
      publish();
      finish();
    }, () => {
      const rain = HUBIN_LEVELS[level].rain && state.dog.x > 90 && state.dog.x < HUBIN_LEVELS[level].length - 80;
      renderHubin(surface.ctx, surface.width, surface.height, state, theme, overlay, sensors, rain);
    });

    return {
      destroy() {
        loop.destroy();
        surface.destroy();
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
      },
      setLevel(value) {
        level = clamp(value, 0, 2);
        reset();
        sensors = { rgb: true, lidar: level > 0, sonar: level > 0, admittance: true };
        publish();
        refresh();
      },
      restart() { reset(); publish(); refresh(); },
      setPaused(value) { loop.pause(value); },
      setPhysicsOverlay(value) { overlay = value; },
      setTheme(value) { theme = value; },
    };
  },
};

export default hubinGuidedogGame;
