import { useCallback, useEffect, useRef, useState } from 'react';
import { SoundFX } from './audio/soundFx';
import { ArenaEngine } from './canvas/arenaEngine';
import { BottomHud } from './components/BottomHud';
import { SelectionModal } from './components/SelectionModal';
import { ResultModal } from './components/ResultModal';
import { SettingsModal } from './components/SettingsModal';
import { TopHud } from './components/TopHud';
import { CHARACTERS, ENEMIES } from './data/roster';
import {
  BattleResult,
  CharacterId,
  EnemyId,
  GamePhase,
  HudSnapshot,
} from './types/game';

function buildInitialHud(charId: CharacterId, enemyId: EnemyId): HudSnapshot {
  const hero = CHARACTERS[charId];
  const boss = ENEMIES[enemyId];
  return {
    playerName: hero.name,
    playerHp: hero.maxHp,
    playerMaxHp: hero.maxHp,
    playerShield: hero.maxShield,
    playerMaxShield: hero.maxShield,
    playerColor: hero.accentHex,
    bossName: boss.name,
    bossHp: boss.maxHp,
    bossMaxHp: boss.maxHp,
    bossColor: boss.accentHex,
    cooldowns: hero.skills.map(() => 0),
    maxCooldowns: hero.skills.map((s) => s.cooldown),
    activeSkills: hero.skills,
    titanBattleMode: false,
    tvmanScreenMode: charId === 'tvman' ? 'red' : undefined,
    tvmanSwordLost: false,
    damageDealt: 0,
    elapsedSeconds: 0,
  };
}

export default function App() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ArenaEngine | null>(null);
  const sfxRef = useRef<SoundFX>(new SoundFX());

  const [phase, setPhase] = useState<GamePhase>('MENU');
  const [selectedChar, setSelectedChar] = useState<CharacterId>('videotaper');
  const [selectedEnemy, setSelectedEnemy] = useState<EnemyId>('gman4');
  const [forceLandscape, setForceLandscape] = useState(false);
  const [muted, setMuted] = useState(false);
  const [articulatedKnees, setArticulatedKnees] = useState(false);
  const [oldGt4Model, setOldGt4Model] = useState(() => {
    try {
      return localStorage.getItem('titan_arena_old_gt4') === 'true';
    } catch {
      return false;
    }
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [lastResult, setLastResult] = useState<BattleResult | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(() => buildInitialHud('videotaper', 'gman4'));

  useEffect(() => {
    engineRef.current?.setArticulatedKnees(articulatedKnees);
  }, [articulatedKnees]);

  useEffect(() => {
    engineRef.current?.setOldGt4Model(oldGt4Model);
  }, [oldGt4Model]);

  useEffect(() => {
    if (phase === 'MENU') {
      sfxRef.current.setBgmMode('menu', false);
    } else if (phase === 'PLAYING') {
      sfxRef.current.setBgmMode('battle', true);
    } else {
      sfxRef.current.setBgmMode('none');
    }
  }, [phase]);

  useEffect(() => {
    const unlock = () => {
      sfxRef.current.resumeBgmOnGesture();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Initialize ArenaEngine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new ArenaEngine(
      canvas,
      sfxRef.current,
      (snapshot) => setHud(snapshot),
      (result) => {
        setLastResult(result);
        setPhase(result.outcome);
      }
    );
    engine.setArticulatedKnees(articulatedKnees);
    engine.setOldGt4Model(oldGt4Model);
    engineRef.current = engine;

    const resizeCanvas = () => {
      const stage = stageRef.current;
      if (!stage) return;
      engine.resize(stage.clientWidth, stage.clientHeight);
    };

    resizeCanvas();
    const observer = new ResizeObserver(resizeCanvas);
    if (stageRef.current) {
      observer.observe(stageRef.current);
    }
    window.addEventListener('resize', resizeCanvas);

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      observer.disconnect();
      engine.stop();
      engineRef.current = null;
    };
  }, []);

  // Sync forceLandscape mode to engine and resize canvas
  useEffect(() => {
    engineRef.current?.setForceLandscape(forceLandscape);
    const stage = stageRef.current;
    if (stage && engineRef.current) {
      const raf = requestAnimationFrame(() => {
        engineRef.current?.resize(stage.clientWidth, stage.clientHeight);
      });
      return () => cancelAnimationFrame(raf);
    }
  }, [forceLandscape]);

  const startBattle = useCallback(
    (charId: CharacterId, enemyId: EnemyId) => {
      sfxRef.current.init();
      setSelectedChar(charId);
      setSelectedEnemy(enemyId);
      setLastResult(null);
      setHud(buildInitialHud(charId, enemyId));
      setPhase('PLAYING');
      engineRef.current?.startBattle(charId, enemyId);
    },
    []
  );

  // Keyboard & mouse combat controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase !== 'PLAYING') return;
      const engine = engineRef.current;
      if (!engine) return;

      engine.setKey(e.code, true);

      if (e.code === 'Digit1') {
        engine.triggerSkill(0);
      } else if (e.code === 'Digit2' || e.code === 'KeyQ') {
        engine.triggerSkill(1);
      } else if (e.code === 'Digit3' || e.code === 'KeyE') {
        engine.triggerSkill(2);
      } else if (e.code === 'Digit4' || e.code === 'KeyR') {
        engine.triggerSkill(3);
      } else if (e.code === 'Digit5' || e.code === 'KeyF' || e.code === 'Space') {
        engine.triggerSkill(4);
      } else if (e.code === 'Digit6' || e.code === 'KeyC') {
        engine.triggerSkill(5);
      } else if (e.code === 'Digit7' || e.code === 'KeyX') {
        engine.triggerSkill(6);
      } else if (e.code === 'Escape') {
        engine.stop();
        setPhase('MENU');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      engineRef.current?.setKey(e.code, false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [phase]);

  const handleOpenMenu = useCallback(() => {
    engineRef.current?.stop();
    setPhase('MENU');
  }, []);

  const handleOpenSettings = useCallback(() => {
    setSettingsOpen(true);
  }, []);

  const handleToggleMute = useCallback(() => {
    const isMuted = sfxRef.current.toggleMute();
    setMuted(isMuted);
  }, []);

  const handleToggleArticulatedKnees = useCallback(() => {
    setArticulatedKnees((prev) => !prev);
  }, []);

  const handleToggleOldGt4Model = useCallback(() => {
    setOldGt4Model((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('titan_arena_old_gt4', String(next));
      } catch {}
      return next;
    });
  }, []);

  const handleToggleLandscape = useCallback(() => {
    setForceLandscape((prev) => !prev);
  }, []);

  return (
    <div className="relative w-full h-full flex flex-col justify-between bg-slate-950 overflow-hidden">
      <div
        id="gameStage"
        ref={stageRef}
        className={`relative w-full h-full overflow-hidden ${forceLandscape ? 'force-landscape' : ''}`}
      >
        <canvas
          ref={canvasRef}
          onMouseMove={(e) => {
            if (phase === 'PLAYING') {
              engineRef.current?.setMouseScreenPosition(e.clientX, e.clientY);
            }
          }}
          onMouseDown={(e) => {
            if (phase !== 'PLAYING') return;
            engineRef.current?.setMouseScreenPosition(e.clientX, e.clientY);
            if (e.button === 0) {
              engineRef.current?.triggerSkill(0);
            } else if (e.button === 2) {
              engineRef.current?.triggerSkill(1);
            }
          }}
          onContextMenu={(e) => e.preventDefault()}
          className="block w-full h-full cursor-crosshair"
        />

        <TopHud
          hud={hud}
          muted={muted}
          forceLandscape={forceLandscape}
          onOpenMenu={handleOpenMenu}
          onToggleLandscape={handleToggleLandscape}
          onToggleMute={handleToggleMute}
        />

        <BottomHud
          charId={selectedChar}
          hud={hud}
          forceLandscape={forceLandscape}
          onJoystickMove={(x, y) => engineRef.current?.setJoystick(x, y)}
          onTriggerSkill={(slot) => engineRef.current?.triggerSkill(slot, true)}
        />
      </div>

      <SelectionModal
        phase={phase}
        selectedChar={selectedChar}
        selectedEnemy={selectedEnemy}
        forceLandscape={forceLandscape}
        lastResult={lastResult}
        oldGt4Model={oldGt4Model}
        articulatedKnees={articulatedKnees}
        onSelectCharAndPlay={(charId) => startBattle(charId, selectedEnemy)}
        onSelectEnemy={(enemyId) => {
          setSelectedEnemy(enemyId);
          setHud(buildInitialHud(selectedChar, enemyId));
        }}
        onStartBattle={() => startBattle(selectedChar, selectedEnemy)}
        onToggleLandscape={handleToggleLandscape}
        onOpenSettings={handleOpenSettings}
      />

      <ResultModal
        phase={phase}
        selectedChar={selectedChar}
        selectedEnemy={selectedEnemy}
        lastResult={lastResult}
        onRestart={() => startBattle(selectedChar, selectedEnemy)}
        onGoToMenu={() => {
          engineRef.current?.stop();
          setPhase('MENU');
        }}
      />

      <SettingsModal
        isOpen={settingsOpen}
        muted={muted}
        articulatedKnees={articulatedKnees}
        oldGt4Model={oldGt4Model}
        onClose={() => setSettingsOpen(false)}
        onToggleMute={handleToggleMute}
        onToggleArticulatedKnees={handleToggleArticulatedKnees}
        onToggleOldGt4Model={handleToggleOldGt4Model}
      />
    </div>
  );
}
