import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Server] Web application running on port ${PORT}`);
    // Start Telegram polling after web server is listening
    startTelegramPolling().catch((err) => {
      console.error('[Telegram Bot] Fatal polling loop error:', err);
    });
  });
}

startServer();
