import { useEffect, useMemo, useState } from 'react';
import type { GameId, GameModule } from './core/game-contract';
import { createAudioSynth } from './core/audio-synth';
import { getTotalStars, setMuted, setTheme, useSaveStore } from './core/save-store';
import { getGameModule } from './games/registry';
import { CommandBar } from './ui/CommandBar';
import { LabConsoleHub } from './ui/LabConsoleHub';
import { ExperimentStage } from './ui/ExperimentStage';
import { BriefingSheet } from './ui/BriefingSheet';
import { ScienceCodexModal } from './ui/ScienceCodexModal';

export default function App() {
  const save = useSaveStore();
  const audioSynth = useMemo(() => createAudioSynth(save.muted), []);
  const [activeGame, setActiveGame] = useState<GameId | null>(null);
  const [activeLevel, setActiveLevel] = useState<0 | 1 | 2>(0);
  const [briefingTarget, setBriefingTarget] = useState<{ id: GameId; level: 0 | 1 | 2 } | null>(null);
  const [briefingOpen, setBriefingOpen] = useState(false);
  const [codexOpen, setCodexOpen] = useState(false);
  const [codexEntry, setCodexEntry] = useState<string | null>(null);
  const module: GameModule | undefined = activeGame ? getGameModule(activeGame) : undefined;

  useEffect(() => { document.documentElement.dataset.efTheme = save.theme; }, [save.theme]);
  useEffect(() => { audioSynth.setMuted(save.muted); }, [audioSynth, save.muted]);

  const openCodex = (entryId?: string) => { setCodexEntry(entryId ?? null); setCodexOpen(true); };
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || event.repeat || briefingOpen || codexOpen || !activeGame) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      event.preventDefault();
      openCodex();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeGame, briefingOpen, codexOpen]);

  const startExperiment = (id: GameId, level: number) => {
    setActiveGame(id);
    setActiveLevel(Math.max(0, Math.min(2, level)) as 0 | 1 | 2);
    setBriefingOpen(false);
  };
  const startFromBriefing = () => {
    if (briefingTarget) startExperiment(briefingTarget.id, briefingTarget.level);
    else setBriefingOpen(false);
    setBriefingTarget(null);
  };
  const backToHub = () => { setActiveGame(null); setBriefingOpen(false); };
  const toggleTheme = () => setTheme(save.theme === 'light' ? 'dark' : 'light');
  const toggleMute = () => setMuted(!save.muted);
  const briefingModule = briefingTarget ? getGameModule(briefingTarget.id)! : module ?? getGameModule(activeGame ?? 'qiantang-parkour')!;

  return <div className="app-shell" data-view={module ? 'experiment' : 'hub'}>
    <CommandBar totalStars={getTotalStars()} unlocked={save.unlockedCodex.length} theme={save.theme} muted={save.muted} inExperiment={Boolean(module)} onBack={backToHub} onOpenCodex={() => openCodex()} onToggleTheme={toggleTheme} onToggleMuted={toggleMute} />
    {module ? <ExperimentStage key={module.meta.id} module={module} initialLevel={activeLevel} audio={audioSynth} modalOpen={briefingOpen || codexOpen} onLevelChange={setActiveLevel} onOpenBriefing={() => { setBriefingTarget(null); setBriefingOpen(true); }} onOpenCodex={openCodex} onBack={backToHub} /> : <LabConsoleHub onStartExperiment={startExperiment} onOpenBriefing={(id, level) => { setBriefingTarget({ id, level: level as 0 | 1 | 2 }); setActiveLevel(level as 0 | 1 | 2); setBriefingOpen(true); }} />}
    <BriefingSheet open={briefingOpen} module={briefingModule} levelIndex={activeLevel} onSelectLevel={level => { setActiveLevel(level); setBriefingTarget(target => target ? { ...target, level } : null); }} onStart={startFromBriefing} onClose={() => { setBriefingOpen(false); setBriefingTarget(null); }} />
    <ScienceCodexModal open={codexOpen} initialEntryId={codexEntry} onClose={() => setCodexOpen(false)} />
  </div>;
}
