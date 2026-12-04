import { useCallback, useEffect, useRef, useState } from 'react';
import { SoundFX } from './audio/soundFx';
import { ArenaEngine } from './canvas/arenaEngine';
import { BottomHud } from './components/BottomHud';
import { SelectionModal } from './components/SelectionModal';
import { ResultModal } from './components/ResultModal';
import { SettingsModal } from './components/SettingsModal';
import { PvpModal } from './components/PvpModal';
import { TopHud } from './components/TopHud';
import { FpsCounter } from './components/FpsCounter';
import { SecretCodeModal } from './components/SecretCodeModal';
import { CHARACTERS, ENEMIES } from './data/roster';
import {
  BattleResult,
  CharacterId,
  EnemyId,
  GamePhase,
  HudSnapshot,
  PvpRoomSummary,
} from './types/game';
import { pvpClient } from './network/pvpClient';
import {
  getCustomNickname,
  getUserProfile,
  loadLocalCoins,
  saveLocalCoins,
  setCustomNickname,
  syncCoinsWithServer,
  addCoinOnServer,
  loadUnlockedChars,
  saveUnlockedChars,
  UserProfile,
} from './utils/userProfile';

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
  const [showFps, setShowFps] = useState(() => {
    try {
      return localStorage.getItem('titan_arena_show_fps') === 'true';
    } catch {
      return false;
    }
  });
  const [userProfile, setUserProfile] = useState<UserProfile>(() => getUserProfile());
  const [customNickname, setCustomNicknameState] = useState<string>(() => getCustomNickname());
  const [coins, setCoins] = useState<number>(() => loadLocalCoins(getUserProfile().id));
  const [unlockedChars, setUnlockedChars] = useState<Record<string, boolean>>(() => loadUnlockedChars(getUserProfile().id));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pvpOpen, setPvpOpen] = useState(false);
  const [secretCodeModalOpen, setSecretCodeModalOpen] = useState(false);
  const [lastResult, setLastResult] = useState<BattleResult | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(() => buildInitialHud('videotaper', 'gman4'));

  const awardVictoryCoinRef = useRef<(enemyId?: EnemyId) => void>(() => {});

  const awardVictoryCoin = useCallback((enemyId?: EnemyId) => {
    const reward = enemyId && ENEMIES[enemyId] ? ENEMIES[enemyId].coinReward : 150;
    setCoins((prev) => {
      const next = prev + reward;
      saveLocalCoins(userProfile.id, next);
      addCoinOnServer(userProfile.id, reward).catch(() => {});
      return next;
    });
  }, [userProfile.id]);

  useEffect(() => {
    awardVictoryCoinRef.current = awardVictoryCoin;
  }, [awardVictoryCoin]);

  const handleUnlockChar = useCallback((charId: CharacterId) => {
    const charDef = CHARACTERS[charId];
    if (!charDef || unlockedChars[charId]) return;
    const price = charDef.coinPrice ?? 0;
    if (coins >= price) {
      setCoins((prev) => {
        const next = Math.max(0, prev - price);
        saveLocalCoins(userProfile.id, next);
        addCoinOnServer(userProfile.id, -price).catch(() => {});
        return next;
      });
      setUnlockedChars((prev) => {
        const next = { ...prev, [charId]: true };
        saveUnlockedChars(userProfile.id, next);
        return next;
      });
    }
  }, [coins, userProfile.id, unlockedChars]);

  const handleAddBonusCoins = useCallback((amount: number) => {
    setCoins((prev) => {
      const next = prev + amount;
      saveLocalCoins(userProfile.id, next);
      addCoinOnServer(userProfile.id, amount).catch(() => {});
      return next;
    });
  }, [userProfile.id]);

  // Synchronize coins with server if available (keeps localStorage as resilient source)
  useEffect(() => {
    syncCoinsWithServer(userProfile.id, coins).then((synced) => {
      if (synced !== coins) {
        setCoins(synced);
      }
    });
  }, [userProfile.id]);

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
        if (result.outcome === 'VICTORY' && !result.pvpOpponentName) {
          awardVictoryCoinRef.current(result.enemyId);
        }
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

  const startPvpBattle = useCallback((matchRoom: PvpRoomSummary, isHost: boolean) => {
    const me = isHost ? matchRoom.host : matchRoom.guest;
    const opp = isHost ? matchRoom.guest : matchRoom.host;
    if (!me || !opp) return;

    sfxRef.current.init();
    setPvpOpen(false);
    setSelectedChar(me.character);
    setLastResult(null);
    setPhase('PLAYING');

    pvpClient.setHandlers({
      onOpponentSync: (state) => {
        engineRef.current?.applyRemoteSync(state);
      },
      onOpponentEvent: (event) => {
        engineRef.current?.applyRemoteEvent(event);
      },
      onOpponentLeft: () => {
        engineRef.current?.applyRemoteEvent({ kind: 'forfeit' });
      },
    });

    engineRef.current?.startPvpBattle({
      myCharId: me.character,
      opponentCharId: opp.character,
      opponentName: opp.name,
      isHost,
      onSyncState: (state) => pvpClient.sendGameSync(state),
      onEvent: (event) => pvpClient.sendGameEvent(event),
    });
  }, []);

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
        if (engine.isPvpMode) {
          pvpClient.sendGameEvent({ kind: 'forfeit' });
          pvpClient.leaveRoom();
        }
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
    if (engineRef.current?.isPvpMode) {
      pvpClient.sendGameEvent({ kind: 'forfeit' });
      pvpClient.leaveRoom();
    }
    engineRef.current?.stop();
    setPhase('MENU');
  }, []);

  const handleSaveNickname = useCallback((nickname: string) => {
    setCustomNickname(nickname);
    setCustomNicknameState(getCustomNickname());
    setUserProfile(getUserProfile());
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

  const handleToggleShowFps = useCallback(() => {
    setShowFps((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('titan_arena_show_fps', String(next));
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
          coins={coins}
          muted={muted}
          forceLandscape={forceLandscape}
          onOpenMenu={handleOpenMenu}
          onOpenSettings={handleOpenSettings}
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

      {showFps && <FpsCounter phase={phase} forceLandscape={forceLandscape} />}

      <SelectionModal
        phase={phase}
        selectedChar={selectedChar}
        selectedEnemy={selectedEnemy}
        forceLandscape={forceLandscape}
        lastResult={lastResult}
        coins={coins}
        userProfile={userProfile}
        oldGt4Model={oldGt4Model}
        articulatedKnees={articulatedKnees}
        unlockedChars={unlockedChars}
        onSelectCharAndPlay={(charId) => startBattle(charId, selectedEnemy)}
        onSelectEnemy={(enemyId) => {
          setSelectedEnemy(enemyId);
          setHud(buildInitialHud(selectedChar, enemyId));
        }}
        onStartBattle={() => startBattle(selectedChar, selectedEnemy)}
        onToggleLandscape={handleToggleLandscape}
        onUnlockChar={handleUnlockChar}
        onOpenSecretCode={() => setSecretCodeModalOpen(true)}
        onOpenSettings={handleOpenSettings}
        onOpenPvp={() => setPvpOpen(true)}
      />

      <SecretCodeModal
        isOpen={secretCodeModalOpen}
        onClose={() => setSecretCodeModalOpen(false)}
        onAddCoins={handleAddBonusCoins}
      />

      <ResultModal
        phase={phase}
        selectedChar={selectedChar}
        selectedEnemy={selectedEnemy}
        lastResult={lastResult}
        coins={coins}
        onRestart={() => {
          if (lastResult?.pvpOpponentName) {
            engineRef.current?.stop();
            setPhase('MENU');
            setPvpOpen(true);
          } else {
            startBattle(selectedChar, selectedEnemy);
          }
        }}
        onGoToMenu={() => {
          if (lastResult?.pvpOpponentName) {
            pvpClient.leaveRoom();
          }
          engineRef.current?.stop();
          setPhase('MENU');
        }}
      />

      <PvpModal
        isOpen={pvpOpen}
        userProfile={userProfile}
        selectedChar={selectedChar}
        onClose={() => setPvpOpen(false)}
        onStartPvpMatch={startPvpBattle}
        onSelectChar={(charId) => setSelectedChar(charId)}
      />

      <SettingsModal
        isOpen={settingsOpen}
        muted={muted}
        articulatedKnees={articulatedKnees}
        oldGt4Model={oldGt4Model}
        showFps={showFps}
        currentNickname={customNickname || userProfile.displayName}
        onClose={() => setSettingsOpen(false)}
        onToggleMute={handleToggleMute}
        onToggleArticulatedKnees={handleToggleArticulatedKnees}
        onToggleOldGt4Model={handleToggleOldGt4Model}
        onToggleShowFps={handleToggleShowFps}
        onSaveNickname={handleSaveNickname}
      />
    </div>
  );
}
