import React, { useState, useEffect } from 'react';
import { CHARACTER_LIST, CHARACTERS } from '../data/roster';
import { CharacterId, PvpRoomSummary } from '../types/game';
import { pvpClient } from '../network/pvpClient';
import { UserProfile } from '../utils/userProfile';
import { PreviewCanvas } from './SelectionModal';

interface PvpModalProps {
  isOpen: boolean;
  userProfile: UserProfile;
  selectedChar: CharacterId;
  onClose: () => void;
  onStartPvpMatch: (matchRoom: PvpRoomSummary, isHost: boolean) => void;
  onSelectChar: (charId: CharacterId) => void;
}

export const PvpModal: React.FC<PvpModalProps> = ({
  isOpen,
  userProfile,
  selectedChar,
  onClose,
  onStartPvpMatch,
  onSelectChar,
}) => {
  const [tab, setTab] = useState<'create' | 'join'>('create');
  const [room, setRoom] = useState<PvpRoomSummary | null>(null);
  const [isHost, setIsHost] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [password, setPassword] = useState('');
  const [hasPassword, setHasPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    pvpClient.setHandlers({
      onRoomCreated: (newRoom) => {
        setRoom(newRoom);
        setIsHost(true);
        setErrorMsg('');
        setLoading(false);
      },
      onRoomJoined: (newRoom) => {
        setRoom(newRoom);
        setIsHost(false);
        setErrorMsg('');
        setLoading(false);
      },
      onRoomUpdated: (updatedRoom) => {
        setRoom({ ...updatedRoom });
      },
      onKicked: (msg) => {
        setRoom(null);
        setIsHost(false);
        setErrorMsg(msg || 'Вас исключили из комнаты');
      },
      onMatchStarted: (matchRoom) => {
        setRoom(matchRoom);
        onStartPvpMatch(matchRoom, pvpClient.isRoomHost());
      },
      onOpponentLeft: (msg) => {
        const currentRoom = pvpClient.getRoom();
        setRoom(currentRoom ? { ...currentRoom } : null);
        setIsHost(pvpClient.isRoomHost());
        setErrorMsg(msg || 'Соперник покинул игру');
      },
      onError: (msg) => {
        setErrorMsg(msg);
        setLoading(false);
      },
    });

    // Check if client already in a room
    const current = pvpClient.getRoom();
    if (current) {
      setRoom(current);
      setIsHost(pvpClient.isRoomHost());
    }
  }, [isOpen, onStartPvpMatch]);

  if (!isOpen) return null;

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    await pvpClient.createRoom({
      name: userProfile.displayName,
      character: selectedChar,
      password: hasPassword ? password.trim() : undefined,
      userId: userProfile.id,
    });
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) {
      setErrorMsg('Введите код комнаты');
      return;
    }
    setErrorMsg('');
    setLoading(true);
    await pvpClient.joinRoom({
      code: joinCode.trim().toUpperCase(),
      name: userProfile.displayName,
      character: selectedChar,
      password: password.trim() || undefined,
      userId: userProfile.id,
    });
  };

  const handleKickGuest = () => {
    if (isHost && room?.guest) {
      pvpClient.kickPlayer();
    }
  };

  const handleStartMatch = () => {
    if (isHost && room?.guest) {
      pvpClient.startMatch();
    }
  };

  const handleLeaveRoom = () => {
    pvpClient.leaveRoom();
    setRoom(null);
    setIsHost(false);
    setErrorMsg('');
  };

  const handleCopyCode = () => {
    if (!room?.code) return;
    try {
      navigator.clipboard.writeText(room.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleSelectCharacter = (charId: CharacterId) => {
    onSelectChar(charId);
    if (room) {
      pvpClient.changeCharacter(charId);
    }
  };

  const hostHero = room ? CHARACTERS[room.host.character] : CHARACTERS[selectedChar];
  const guestHero = room?.guest ? CHARACTERS[room.guest.character] : null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 bg-tactical-grid backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="relative max-w-xl w-full bg-slate-900 border-2 border-rose-500 clip-chamfer p-4 sm:p-5 shadow-[8px_8px_0px_#020617] text-left">
        <div className="pointer-events-none absolute inset-0 bg-scanlines opacity-50" />

        <div className="relative z-10">
          {/* Header */}
          <div className="flex justify-between items-center mb-3">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 bg-rose-600 text-white font-display text-xs font-black uppercase tracking-wider -skew-x-12">
                PVP 1 VS 1
              </span>
              <h2 className="font-display text-base sm:text-lg font-black text-white uppercase tracking-wide">
                ОНЛАЙН СРАЖЕНИЕ
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="arcade-btn px-2.5 py-1 bg-slate-800 border border-slate-600 text-slate-300 font-display text-xs cursor-pointer hover:border-rose-400"
            >
              ✕
            </button>
          </div>

          {/* Error Banner */}
          {errorMsg && (
            <div className="mb-3 p-2 bg-rose-950/80 border border-rose-500/80 text-rose-200 text-xs font-bold flex items-center justify-between">
              <span>⚠ {errorMsg}</span>
              <button
                type="button"
                onClick={() => setErrorMsg('')}
                className="text-rose-300 hover:text-white text-xs ml-2"
              >
                ✕
              </button>
            </div>
          )}

          {/* ROOM VIEW */}
          {room ? (
            <div className="space-y-3.5">
              {/* Room Code Bar */}
              <div className="bg-slate-950 border-2 border-rose-500/60 p-3 flex flex-wrap items-center justify-between gap-2.5">
                <div>
                  <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                    КОД КОМНАТЫ ДЛЯ ДРУГА
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="font-display text-xl sm:text-2xl font-black text-rose-400 tracking-widest font-mono">
                      {room.code}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="arcade-btn px-2.5 py-1 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 font-display text-[11px] cursor-pointer"
                    >
                      {copied ? '✓ СКОПИРОВАНО' : 'СКОПИРОВАТЬ'}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {room.hasPassword && (
                    <span className="px-2 py-1 bg-amber-500/20 border border-amber-500/50 text-amber-300 font-display text-[10px] font-bold">
                      🔒 С ПАРОЛЕМ
                    </span>
                  )}
                  <span className="px-2 py-1 bg-emerald-500/20 border border-emerald-500/50 text-emerald-300 font-display text-[10px] font-bold">
                    👥 2 ИГРОКА
                  </span>
                </div>
              </div>

              {/* Both Players Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Host Card */}
                <div className="bg-slate-950 border-2 border-teal-400/80 p-3 relative">
                  <div className="flex items-center justify-between mb-2">
                    <span className="px-2 py-0.5 bg-teal-400 text-slate-950 font-display text-[10px] font-black uppercase">
                      ОРГАНИЗАТОР (ХОСТ)
                    </span>
                    {isHost && (
                      <span className="text-[10px] text-teal-300 font-bold uppercase">
                        (ЭТО ВЫ)
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <PreviewCanvas kind="char" id={room.host.character} active={true} />
                    <div className="min-w-0 flex-1">
                      <div className="font-display text-sm font-bold text-white truncate">
                        {room.host.name}
                      </div>
                      <div className="text-xs font-display font-semibold" style={{ color: hostHero.accentHex }}>
                        {hostHero.name}
                      </div>
                      <div className="text-[11px] font-mono-num text-slate-400">
                        {hostHero.maxHp} HP
                      </div>
                    </div>
                  </div>
                </div>

                {/* Guest Card */}
                <div className={`bg-slate-950 border-2 p-3 relative ${room.guest ? 'border-amber-400/80' : 'border-dashed border-slate-700'}`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className={`px-2 py-0.5 font-display text-[10px] font-black uppercase ${
                      room.guest ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-400'
                    }`}>
                      СОПЕРНИК (ГОСТЬ)
                    </span>
                    {!isHost && room.guest && (
                      <span className="text-[10px] text-amber-300 font-bold uppercase">
                        (ЭТО ВЫ)
                      </span>
                    )}
                  </div>

                  {room.guest && guestHero ? (
                    <div>
                      <div className="flex items-center gap-3">
                        <PreviewCanvas kind="char" id={room.guest.character} active={true} />
                        <div className="min-w-0 flex-1">
                          <div className="font-display text-sm font-bold text-white truncate">
                            {room.guest.name}
                          </div>
                          <div className="text-xs font-display font-semibold" style={{ color: guestHero.accentHex }}>
                            {guestHero.name}
                          </div>
                          <div className="text-[11px] font-mono-num text-slate-400">
                            {guestHero.maxHp} HP
                          </div>
                        </div>
                      </div>

                      {/* Host can KICK guest so their friend can enter */}
                      {isHost && (
                        <div className="mt-2.5 pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
                          <span className="text-[10px] text-slate-400">
                            Не тот игрок?
                          </span>
                          <button
                            type="button"
                            onClick={handleKickGuest}
                            className="arcade-btn px-2.5 py-1 bg-rose-950 hover:bg-rose-900 border border-rose-500 text-rose-200 font-display text-[10px] font-bold uppercase cursor-pointer"
                            title="Выгнать игрока, чтобы зашел твой друг"
                          >
                            🚫 ВЫГНАТЬ
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="py-4 text-center">
                      <div className="inline-block w-3 h-3 rounded-full bg-amber-400 animate-ping mb-1.5" />
                      <div className="font-display text-xs text-amber-300 uppercase tracking-wide">
                        ОЖИДАНИЕ ДРУГА...
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1">
                        Сообщите код <span className="text-white font-mono font-bold">{room.code}</span> сопернику
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Character Selector for user in room */}
              <div className="bg-slate-950 border border-slate-800 p-2.5">
                <div className="text-[10px] font-display text-slate-400 uppercase tracking-wider mb-2">
                  ВЫБЕРИТЕ ВАШЕГО ТИТАНА:
                </div>
                <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
                  {CHARACTER_LIST.map((char) => {
                    const isSelected = selectedChar === char.id;
                    return (
                      <button
                        key={char.id}
                        type="button"
                        onClick={() => handleSelectCharacter(char.id)}
                        className={`arcade-btn flex items-center gap-1.5 px-2 py-1.5 border text-left shrink-0 cursor-pointer ${
                          isSelected
                            ? 'bg-slate-800 border-white text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-600'
                        }`}
                      >
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: char.accentHex }} />
                        <span className="font-display text-[11px] font-bold">{char.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                {isHost ? (
                  <button
                    type="button"
                    onClick={handleStartMatch}
                    disabled={!room.guest}
                    className={`arcade-btn flex-1 py-3 font-display text-sm tracking-wider uppercase border-2 ${
                      room.guest
                        ? 'bg-rose-600 hover:bg-rose-500 border-rose-300 text-white cursor-pointer shadow-[0_0_15px_rgba(244,63,94,0.4)]'
                        : 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {room.guest ? '⚔️ НАЧАТЬ БОЙ' : '⏳ ОЖИДАНИЕ ИГРОКА 2'}
                  </button>
                ) : (
                  <div className="flex-1 py-3 bg-slate-950 border-2 border-amber-500/50 text-amber-300 font-display text-xs text-center uppercase tracking-wide flex items-center justify-center gap-2">
                    <span className="inline-block w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                    ОЖИДАНИЕ СТАРТА ОТ ХОСТА...
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleLeaveRoom}
                  className="arcade-btn px-5 py-3 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-300 font-display text-xs uppercase cursor-pointer"
                >
                  ВЫЙТИ ИЗ КОМНАТЫ
                </button>
              </div>
            </div>
          ) : (
            /* CREATE OR JOIN LOBBY */
            <div>
              {/* Tabs */}
              <div className="grid grid-cols-2 gap-2 mb-4">
                <button
                  type="button"
                  onClick={() => {
                    setTab('create');
                    setErrorMsg('');
                  }}
                  className={`arcade-btn py-2 text-center font-display text-xs font-bold uppercase border-2 cursor-pointer ${
                    tab === 'create'
                      ? 'bg-rose-600 border-rose-300 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  СОЗДАТЬ КОМНАТУ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('join');
                    setErrorMsg('');
                  }}
                  className={`arcade-btn py-2 text-center font-display text-xs font-bold uppercase border-2 cursor-pointer ${
                    tab === 'join'
                      ? 'bg-rose-600 border-rose-300 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  ВОЙТИ ПО КОДУ
                </button>
              </div>

              {/* Character selection preview */}
              <div className="bg-slate-950 border-2 border-slate-800 p-3 mb-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-display text-xs text-white">ВАШ БОЕЦ: {hostHero.name}</span>
                  <span className="text-[11px] font-mono-num text-teal-400 font-bold">{hostHero.maxHp} HP</span>
                </div>
                <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
                  {CHARACTER_LIST.map((char) => {
                    const isSelected = selectedChar === char.id;
                    return (
                      <div
                        key={char.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleSelectCharacter(char.id)}
                        className={`arcade-card cursor-pointer p-1.5 bg-slate-900 border-2 shrink-0 ${
                          isSelected ? 'border-white bg-slate-800' : 'border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        <PreviewCanvas kind="char" id={char.id} active={isSelected} />
                        <div className="font-display text-[10px] text-center mt-1 truncate max-w-[64px]" style={{ color: char.accentHex }}>
                          {char.name.split(' ')[0]}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* CREATE TAB */}
              {tab === 'create' && (
                <form onSubmit={handleCreateRoom} className="space-y-3">
                  <div className="bg-slate-950 border border-slate-800 p-3">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={hasPassword}
                        onChange={(e) => setHasPassword(e.target.checked)}
                        className="w-4 h-4 accent-rose-500 cursor-pointer"
                      />
                      <span className="font-display text-xs text-white uppercase">
                        Установить пароль на комнату
                      </span>
                    </label>

                    {hasPassword && (
                      <div className="mt-2.5">
                        <input
                          type="text"
                          maxLength={12}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Придумайте пароль..."
                          className="w-full bg-slate-900 border border-slate-700 focus:border-rose-400 text-white text-xs px-3 py-2 outline-none font-display tracking-wider"
                        />
                        <div className="text-[10px] text-slate-400 mt-1">
                          Только те, кто знает пароль, смогут войти
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="arcade-btn w-full py-3 bg-rose-600 hover:bg-rose-500 border-2 border-rose-300 text-white font-display text-sm tracking-wider uppercase cursor-pointer"
                  >
                    {loading ? 'СОЗДАНИЕ...' : '🎮 СОЗДАТЬ КОМНАТУ'}
                  </button>
                </form>
              )}

              {/* JOIN TAB */}
              {tab === 'join' && (
                <form onSubmit={handleJoinRoom} className="space-y-3">
                  <div className="bg-slate-950 border border-slate-800 p-3 space-y-2.5">
                    <div>
                      <label className="block font-display text-xs text-white uppercase mb-1">
                        КОД КОМНАТЫ (5 СИМВОЛОВ):
                      </label>
                      <input
                        type="text"
                        maxLength={5}
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                        placeholder="НАПРИМЕР: ABC12"
                        className="w-full bg-slate-900 border border-slate-700 focus:border-rose-400 text-rose-300 font-mono text-base font-black px-3 py-2 outline-none uppercase tracking-widest text-center"
                      />
                    </div>

                    <div>
                      <label className="block font-display text-xs text-slate-300 uppercase mb-1">
                        ПАРОЛЬ (ЕСЛИ ТРЕБУЕТСЯ):
                      </label>
                      <input
                        type="text"
                        maxLength={12}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Пароль от комнаты..."
                        className="w-full bg-slate-900 border border-slate-700 focus:border-rose-400 text-white text-xs px-3 py-2 outline-none font-display tracking-wider"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || !joinCode.trim()}
                    className={`arcade-btn w-full py-3 font-display text-sm tracking-wider uppercase border-2 ${
                      joinCode.trim()
                        ? 'bg-rose-600 hover:bg-rose-500 border-rose-300 text-white cursor-pointer'
                        : 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {loading ? 'ПОДКЛЮЧЕНИЕ...' : '⚡ ВОЙТИ В КОМНАТУ'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
