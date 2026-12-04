import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARED_APP_URL = 'https://ais-pre-3jqrmrstlsgychsynacjah-514645942015.europe-west1.run.app';
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '9148755956:AAH6jduv9-PQjK0HZMlRteYvJ_DsgGfJzVk';
const rawAppUrl = (process.env.SHARED_APP_URL || process.env.APP_URL || SHARED_APP_URL).trim();
const APP_URL = rawAppUrl.replace('://ais-dev-', '://ais-pre-');

let lastUpdateId = 0;
let isPollingRunning = false;

async function sendTelegramReply(
  chatId: number | string,
  text: string,
  isPrivateChat: boolean
) {
  const canUseWebApp = isPrivateChat && APP_URL.startsWith('https://');
  const buildKeyboard = (includeWebApp: boolean) => ({
    inline_keyboard: [
      ...(includeWebApp
        ? [
            [
              {
                text: '🎮 Играть в Skibidi Universe Battle',
                web_app: { url: APP_URL },
              },
            ],
          ]
        : []),
      [
        {
          text: includeWebApp ? '🌐 Открыть в браузере' : '🎮 Играть в Skibidi Universe Battle',
          url: APP_URL,
        },
      ],
    ],
  });

  const postMessage = async (includeWebApp: boolean) => {
    const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        chat_id: chatId,
        text,
        reply_markup: buildKeyboard(includeWebApp),
      }),
    });
    return res.json();
  };

  try {
    let data = await postMessage(canUseWebApp);
    if (!data?.ok && data?.error_code === 400 && canUseWebApp) {
      // Fallback to standard URL inline button if Telegram rejects web_app button in this context
      data = await postMessage(false);
    }
    if (!data?.ok) {
      console.warn('[Telegram Bot] sendMessage skipped:', data?.error_code, data?.description || 'unknown error');
    } else {
      console.log('[Telegram Bot] Response successfully sent to chat', chatId);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn('[Telegram Bot] Failed to send message:', msg);
  }
}

async function handleTelegramMessage(message: any) {
  if (!message || !message.chat) return;
  const chatId = message.chat.id;
  const isPrivateChat = message.chat.type === 'private';
  const text = (message.text || '').trim();

  if (!text) return;
  console.log(`[Telegram Bot] Message from ${chatId} (${message.from?.username || 'unknown'}): "${text}"`);

  if (text.startsWith('/start') || text.startsWith('/play') || text.startsWith('/game')) {
    await sendTelegramReply(
      chatId,
      'Здравствуй, это меню Skibidi Universe Battle, для начала игры нажми на кнопку',
      isPrivateChat
    );
  }
}

async function handleCallbackQuery(callbackQuery: any) {
  if (!callbackQuery?.id) return;
  try {
    await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/answerCallbackQuery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({ callback_query_id: callbackQuery.id }),
    });
  } catch {
    // Ignore transient callback answer failures
  }
}

async function startTelegramPolling() {
  if (isPollingRunning) return;
  if (!BOT_TOKEN) {
    console.warn('[Telegram Bot] TELEGRAM_BOT_TOKEN not set; polling disabled.');
    return;
  }
  isPollingRunning = true;

  console.log('[Telegram Bot] Initializing bot polling mode...');

  // Delete any existing webhook so getUpdates polling works without conflicts
  try {
    const delRes = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/deleteWebhook?drop_pending_updates=false`,
      { signal: AbortSignal.timeout(10000) }
    );
    const delData = await delRes.json();
    console.log('[Telegram Bot] Webhook removal result:', delData);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn('[Telegram Bot] Webhook removal warning:', msg);
  }

  console.log('[Telegram Bot] Starting continuous getUpdates polling loop...');

  let backoffMs = 2000;

  while (true) {
    try {
      const url = `https://api.telegram.org/bot${BOT_TOKEN}/getUpdates?offset=${lastUpdateId + 1}&timeout=15`;
      const res = await fetch(url, { signal: AbortSignal.timeout(25000) });
      const data = await res.json();

      if (data && data.ok && Array.isArray(data.result)) {
        backoffMs = 2000;
        for (const update of data.result) {
          if (update.update_id >= lastUpdateId) {
            lastUpdateId = update.update_id;
          }
          if (update.message) {
            await handleTelegramMessage(update.message);
          } else if (update.callback_query) {
            await handleCallbackQuery(update.callback_query);
          }
        }
      } else if (!data?.ok) {
        console.warn('[Telegram Bot] getUpdates non-ok:', data?.error_code, data?.description || '');
        await new Promise((resolve) => setTimeout(resolve, backoffMs));
        backoffMs = Math.min(30000, backoffMs * 2);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[Telegram Bot] Polling reconnect in ${backoffMs / 1000}s:`, msg);
      await new Promise((resolve) => setTimeout(resolve, backoffMs));
      backoffMs = Math.min(30000, backoffMs * 2);
    }
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  const PORT = Number(process.env.PORT) || 3000;

  // Status endpoint to check bot and server health
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      botActive: isPollingRunning,
      lastUpdateId,
      appUrl: APP_URL,
    });
  });

  const dataDir = path.join(__dirname, '.data');
  const coinsFile = path.join(dataDir, 'user_coins.json');

  function getCoinsData(): Record<string, number> {
    try {
      if (fs.existsSync(coinsFile)) {
        return JSON.parse(fs.readFileSync(coinsFile, 'utf-8'));
      }
    } catch {}
    return {};
  }

  function saveCoinsData(data: Record<string, number>) {
    try {
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }
      fs.writeFileSync(coinsFile, JSON.stringify(data, null, 2), 'utf-8');
    } catch (err) {
      console.warn('[Server] Failed to save coins data:', err);
    }
  }

  app.get('/api/coins/:userId', (req, res) => {
    const userId = String(req.params.userId || '').trim();
    if (!userId) return res.status(400).json({ error: 'Missing userId' });
    const data = getCoinsData();
    res.json({ userId, coins: data[userId] || 0 });
  });

  app.post('/api/coins/:userId/add', (req, res) => {
    const userId = String(req.params.userId || '').trim();
    const amount = Number(req.body?.amount ?? 1);
    if (!userId) return res.status(400).json({ error: 'Missing userId' });
    const data = getCoinsData();
    const nextAmount = Math.max(0, (data[userId] || 0) + (isNaN(amount) ? 1 : amount));
    data[userId] = nextAmount;
    saveCoinsData(data);
    res.json({ userId, coins: nextAmount });
  });

  const isProd =
    process.env.NODE_ENV === 'production' ||
    Boolean(process.env.VERCEL) ||
    __filename.endsWith('server.js');

  if (isProd) {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Not found' });
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: process.env.DISABLE_HMR !== 'true' },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);

  // --- Real-Time PvP WebSocket Server & Room Engine ---
  interface PvpClient {
    ws: WebSocket;
    userId: string;
    name: string;
    character: string;
    roomCode?: string;
  }

  interface RoomData {
    code: string;
    password?: string;
    host: PvpClient;
    guest?: PvpClient;
    matchActive: boolean;
    createdAt: number;
  }

  const pvpRooms = new Map<string, RoomData>();

  function sendJson(ws: WebSocket | undefined, data: any) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify(data));
      } catch (err) {
        console.warn('[PvP WS] Send failed:', err);
      }
    }
  }

  function serializeRoom(room: RoomData) {
    return {
      code: room.code,
      hasPassword: Boolean(room.password),
      matchActive: room.matchActive,
      host: {
        id: room.host.userId,
        name: room.host.name,
        character: room.host.character,
        isHost: true,
      },
      guest: room.guest
        ? {
            id: room.guest.userId,
            name: room.guest.name,
            character: room.guest.character,
            isHost: false,
          }
        : undefined,
    };
  }

  function generateRoomCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  }

  function leaveCurrentRoom(client: PvpClient) {
    if (!client.roomCode) return;
    const room = pvpRooms.get(client.roomCode);
    if (!room) {
      client.roomCode = undefined;
      return;
    }

    if (room.host === client) {
      // Host left: close room and inform guest
      if (room.guest) {
        sendJson(room.guest.ws, {
          type: 'room_closed',
          message: 'Хост покинул комнату',
        });
        room.guest.roomCode = undefined;
      }
      pvpRooms.delete(client.roomCode);
    } else if (room.guest === client) {
      // Guest left: reset guest slot and notify host
      room.guest = undefined;
      room.matchActive = false;
      if (room.host) {
        sendJson(room.host.ws, {
          type: 'opponent_left',
          message: 'Соперник покинул комнату',
          room: serializeRoom(room),
        });
      }
    }
    client.roomCode = undefined;
  }

  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const client: PvpClient = {
      ws,
      userId: 'usr_' + Math.random().toString(36).substring(2, 9),
      name: 'Боец',
      character: 'videotaper',
    };

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        switch (msg.type) {
          case 'create_room': {
            leaveCurrentRoom(client);
            let code = generateRoomCode();
            while (pvpRooms.has(code)) {
              code = generateRoomCode();
            }
            if (msg.userId) client.userId = String(msg.userId);
            client.name = String(msg.name || 'Боец').trim().slice(0, 20);
            client.character = String(msg.character || 'videotaper');
            client.roomCode = code;

            const room: RoomData = {
              code,
              password: msg.password ? String(msg.password).trim() : undefined,
              host: client,
              matchActive: false,
              createdAt: Date.now(),
            };
            pvpRooms.set(code, room);

            sendJson(client.ws, {
              type: 'room_created',
              code,
              room: serializeRoom(room),
            });
            break;
          }

          case 'join_room': {
            leaveCurrentRoom(client);
            const code = String(msg.code || '').trim().toUpperCase();
            const room = pvpRooms.get(code);

            if (!room) {
              sendJson(client.ws, {
                type: 'error',
                message: 'Комната с таким кодом не найдена',
              });
              break;
            }
            if (room.guest) {
              sendJson(client.ws, {
                type: 'error',
                message: 'В комнате уже 2 игрока',
              });
              break;
            }
            if (room.matchActive) {
              sendJson(client.ws, {
                type: 'error',
                message: 'Матч в этой комнате уже начался',
              });
              break;
            }
            if (room.password && room.password !== String(msg.password || '').trim()) {
              sendJson(client.ws, {
                type: 'error',
                message: 'Неверный пароль от комнаты',
              });
              break;
            }

            if (msg.userId) client.userId = String(msg.userId);
            client.name = String(msg.name || 'Боец 2').trim().slice(0, 20);
            client.character = String(msg.character || 'videotaper');
            client.roomCode = code;
            room.guest = client;

            const serialized = serializeRoom(room);
            sendJson(client.ws, {
              type: 'room_joined',
              code,
              room: serialized,
            });
            sendJson(room.host.ws, {
              type: 'room_updated',
              room: serialized,
            });
            break;
          }

          case 'kick_player': {
            if (!client.roomCode) break;
            const room = pvpRooms.get(client.roomCode);
            if (!room || room.host !== client) break;
            if (room.guest) {
              const kickedGuest = room.guest;
              room.guest = undefined;
              room.matchActive = false;
              kickedGuest.roomCode = undefined;
              sendJson(kickedGuest.ws, {
                type: 'kicked',
                message: 'Хост исключил вас из комнаты',
              });
              sendJson(room.host.ws, {
                type: 'room_updated',
                room: serializeRoom(room),
              });
            }
            break;
          }

          case 'change_character': {
            if (!client.roomCode) break;
            const room = pvpRooms.get(client.roomCode);
            if (!room) break;
            client.character = String(msg.character || 'videotaper');
            const serialized = serializeRoom(room);
            sendJson(room.host.ws, { type: 'room_updated', room: serialized });
            if (room.guest) {
              sendJson(room.guest.ws, { type: 'room_updated', room: serialized });
            }
            break;
          }

          case 'start_match': {
            if (!client.roomCode) break;
            const room = pvpRooms.get(client.roomCode);
            if (!room || room.host !== client) break;
            if (!room.guest) {
              sendJson(client.ws, {
                type: 'error',
                message: 'Для начала боя нужен 2-й игрок',
              });
              break;
            }
            room.matchActive = true;
            const matchPayload = {
              type: 'match_started',
              room: serializeRoom(room),
            };
            sendJson(room.host.ws, matchPayload);
            sendJson(room.guest.ws, matchPayload);
            break;
          }

          case 'game_sync': {
            if (!client.roomCode) break;
            const room = pvpRooms.get(client.roomCode);
            if (!room) break;
            const opponent = room.host === client ? room.guest : room.host;
            if (opponent) {
              sendJson(opponent.ws, {
                type: 'opponent_sync',
                state: msg.state,
              });
            }
            break;
          }

          case 'game_event': {
            if (!client.roomCode) break;
            const room = pvpRooms.get(client.roomCode);
            if (!room) break;
            if (msg.event?.kind === 'defeated' || msg.event?.kind === 'forfeit') {
              room.matchActive = false;
            }
            const opponent = room.host === client ? room.guest : room.host;
            if (opponent) {
              sendJson(opponent.ws, {
                type: 'opponent_event',
                event: msg.event,
              });
            }
            break;
          }

          case 'leave_room': {
            leaveCurrentRoom(client);
            break;
          }
        }
      } catch (err) {
        console.warn('[PvP WS] Message parse error:', err);
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(client);
    });

    ws.on('error', () => {
      leaveCurrentRoom(client);
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[Server] Web application running on port ${PORT}`);
    // Start Telegram polling after web server is listening
    startTelegramPolling().catch((err) => {
      console.error('[Telegram Bot] Fatal polling loop error:', err);
    });
  });
}

startServer();
