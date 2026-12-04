export interface UserProfile {
  id: string;
  isTelegram: boolean;
  displayName: string;
  username?: string;
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        initData?: string;
        initDataUnsafe?: {
          user?: {
            id: number;
            first_name?: string;
            last_name?: string;
            username?: string;
            language_code?: string;
          };
          query_id?: string;
          auth_date?: number;
          hash?: string;
        };
        expand?: () => void;
        ready?: () => void;
      };
    };
  }
}

export const CUSTOM_NICKNAME_KEY = 'titan_arena_custom_nickname';

export function getCustomNickname(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (localStorage.getItem(CUSTOM_NICKNAME_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function setCustomNickname(nickname: string): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = nickname.trim().slice(0, 20);
    if (trimmed) {
      localStorage.setItem(CUSTOM_NICKNAME_KEY, trimmed);
    } else {
      localStorage.removeItem(CUSTOM_NICKNAME_KEY);
    }
  } catch {}
}

/**
 * Resolves the current user's profile.
 * If opened inside Telegram WebApp, securely gets the active Telegram user's ID and name.
 * If opened in standard browser, uses a dedicated unique browser guest ID so each user
 * has their own separate account even if a link is shared.
 * Custom nickname from settings overrides default display name if set.
 */
export function getUserProfile(): UserProfile {
  if (typeof window === 'undefined') {
    return { id: 'server', isTelegram: false, displayName: 'Боец' };
  }

  const customNick = getCustomNickname();

  // Auto-expand Telegram WebApp viewport if available
  try {
    window.Telegram?.WebApp?.ready?.();
    window.Telegram?.WebApp?.expand?.();
  } catch {}

  const tgUser = window.Telegram?.WebApp?.initDataUnsafe?.user;
  if (tgUser && tgUser.id) {
    const id = String(tgUser.id);
    const defaultDisplayName = tgUser.username
      ? `@${tgUser.username}`
      : tgUser.first_name
        ? tgUser.first_name
        : `TG#${id.slice(-4)}`;
    return {
      id,
      isTelegram: true,
      displayName: customNick || defaultDisplayName,
      username: tgUser.username,
    };
  }

  // Fallback for standalone browser: isolated unique guest ID stored in localStorage
  let guestId = '';
  try {
    guestId = localStorage.getItem('titan_arena_guest_id') || '';
    if (!guestId) {
      guestId = 'guest_' + Math.random().toString(36).substring(2, 9) + Date.now().toString(36).slice(-4);
      localStorage.setItem('titan_arena_guest_id', guestId);
    }
  } catch {
    guestId = 'guest_local';
  }

  return {
    id: guestId,
    isTelegram: false,
    displayName: customNick || `Гость #${guestId.slice(-4)}`,
  };
}

export function getCoinsStorageKey(userId: string): string {
  return `titan_coins_${userId}`;
}

export function loadLocalCoins(userId: string): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = localStorage.getItem(getCoinsStorageKey(userId));
    if (raw !== null) {
      const parsed = parseInt(raw, 10);
      if (!isNaN(parsed) && parsed >= 0) return parsed;
    }
  } catch {}
  return 0;
}

export function saveLocalCoins(userId: string, amount: number) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(getCoinsStorageKey(userId), String(Math.max(0, amount)));
  } catch {}
}

/**
 * Fetch coins from backend server if available, syncing with localStorage.
 */
export async function syncCoinsWithServer(userId: string, localCoins: number): Promise<number> {
  try {
    const res = await fetch(`/api/coins/${encodeURIComponent(userId)}`, {
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      const data = await res.json();
      if (typeof data?.coins === 'number') {
        const synced = Math.max(localCoins, data.coins);
        saveLocalCoins(userId, synced);
        if (synced > data.coins) {
          // Push local excess to server
          addCoinOnServer(userId, synced - data.coins).catch(() => {});
        }
        return synced;
      }
    }
  } catch {
    // Offline or static host (GitHub Pages) — graceful fallback
  }
  return localCoins;
}

/**
 * Send +amount to backend server asynchronously
 */
export async function addCoinOnServer(userId: string, amount: number = 1): Promise<void> {
  try {
    await fetch(`/api/coins/${encodeURIComponent(userId)}/add`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount }),
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    // Fail silently on static GitHub Pages or network failure
  }
}

export function getUnlockedCharsStorageKey(userId: string): string {
  return `titan_unlocked_chars_${userId}`;
}

export function loadUnlockedChars(userId: string): Record<string, boolean> {
  if (typeof window === 'undefined') return { videotaper: true, brute: true };
  try {
    const raw = localStorage.getItem(getUnlockedCharsStorageKey(userId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return { videotaper: true, brute: true, ...parsed };
      }
    }
  } catch {}
  return { videotaper: true, brute: true };
}

export function saveUnlockedChars(userId: string, unlocked: Record<string, boolean>) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(getUnlockedCharsStorageKey(userId), JSON.stringify({ videotaper: true, brute: true, ...unlocked }));
  } catch {}
}
