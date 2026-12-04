import { CharacterId, PvpRoomSummary } from '../types/game';

export type PvpEventHandler = {
  onRoomCreated?: (room: PvpRoomSummary) => void;
  onRoomJoined?: (room: PvpRoomSummary, isHost: boolean) => void;
  onRoomUpdated?: (room: PvpRoomSummary) => void;
  onKicked?: (message: string) => void;
  onMatchStarted?: (room: PvpRoomSummary) => void;
  onOpponentSync?: (state: any) => void;
  onOpponentEvent?: (event: any) => void;
  onOpponentLeft?: (message: string) => void;
  onError?: (message: string) => void;
  onConnectionChange?: (connected: boolean) => void;
};

export class PvpNetworkClient {
  private ws: WebSocket | null = null;
  private handlers: PvpEventHandler = {};
  private currentRoom: PvpRoomSummary | null = null;
  private isHost: boolean = false;
  private reconnectTimer: any = null;
  private intentionallyClosed = false;

  constructor(handlers: PvpEventHandler = {}) {
    this.handlers = handlers;
  }

  public setHandlers(handlers: PvpEventHandler) {
    this.handlers = { ...this.handlers, ...handlers };
  }

  public getRoom(): PvpRoomSummary | null {
    return this.currentRoom;
  }

  public isRoomHost(): boolean {
    return this.isHost;
  }

  public isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  public connect(): Promise<boolean> {
    if (this.isConnected()) return Promise.resolve(true);

    return new Promise((resolve) => {
      try {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const host = window.location.host;
        const wsUrl = `${protocol}//${host}/ws`;

        const ws = new WebSocket(wsUrl);
        this.ws = ws;
        this.intentionallyClosed = false;

        ws.onopen = () => {
          this.handlers.onConnectionChange?.(true);
          resolve(true);
        };

        ws.onclose = () => {
          this.handlers.onConnectionChange?.(false);
          this.ws = null;
          resolve(false);
        };

        ws.onerror = () => {
          this.handlers.onConnectionChange?.(false);
          resolve(false);
        };

        ws.onmessage = (event) => {
          this.handleMessage(event.data);
        };
      } catch (err) {
        resolve(false);
      }
    });
  }

  private handleMessage(data: string) {
    try {
      const msg = JSON.parse(data);
      switch (msg.type) {
        case 'room_created':
          this.currentRoom = msg.room;
          this.isHost = true;
          this.handlers.onRoomCreated?.(msg.room);
          break;

        case 'room_joined':
          this.currentRoom = msg.room;
          this.isHost = false;
          this.handlers.onRoomJoined?.(msg.room, false);
          break;

        case 'room_updated':
          this.currentRoom = msg.room;
          this.handlers.onRoomUpdated?.(msg.room);
          break;

        case 'kicked':
          this.currentRoom = null;
          this.isHost = false;
          this.handlers.onKicked?.(msg.message || 'Вас исключили из комнаты');
          break;

        case 'match_started':
          this.currentRoom = msg.room;
          this.handlers.onMatchStarted?.(msg.room);
          break;

        case 'opponent_sync':
          this.handlers.onOpponentSync?.(msg.state);
          break;

        case 'opponent_event':
          this.handlers.onOpponentEvent?.(msg.event);
          break;

        case 'opponent_left':
          if (msg.room) {
            this.currentRoom = msg.room;
          }
          this.handlers.onOpponentLeft?.(msg.message || 'Соперник вышел');
          break;

        case 'room_closed':
          this.currentRoom = null;
          this.isHost = false;
          this.handlers.onOpponentLeft?.(msg.message || 'Комната закрыта');
          break;

        case 'error':
          this.handlers.onError?.(msg.message || 'Ошибка сети');
          break;
      }
    } catch {}
  }

  private send(payload: any) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(payload));
      } catch {}
    }
  }

  public async createRoom(opts: {
    name: string;
    character: CharacterId;
    password?: string;
    userId?: string;
  }) {
    if (!this.isConnected()) {
      const ok = await this.connect();
      if (!ok) {
        this.handlers.onError?.('Не удалось подключиться к игровому серверу');
        return;
      }
    }
    this.send({
      type: 'create_room',
      name: opts.name,
      character: opts.character,
      password: opts.password,
      userId: opts.userId,
    });
  }

  public async joinRoom(opts: {
    code: string;
    name: string;
    character: CharacterId;
    password?: string;
    userId?: string;
  }) {
    if (!this.isConnected()) {
      const ok = await this.connect();
      if (!ok) {
        this.handlers.onError?.('Не удалось подключиться к игровому серверу');
        return;
      }
    }
    this.send({
      type: 'join_room',
      code: opts.code,
      name: opts.name,
      character: opts.character,
      password: opts.password,
      userId: opts.userId,
    });
  }

  public changeCharacter(character: CharacterId) {
    this.send({
      type: 'change_character',
      character,
    });
  }

  public kickPlayer() {
    this.send({
      type: 'kick_player',
    });
  }

  public startMatch() {
    this.send({
      type: 'start_match',
    });
  }

  public sendGameSync(state: any) {
    this.send({
      type: 'game_sync',
      state,
    });
  }

  public sendGameEvent(event: any) {
    this.send({
      type: 'game_event',
      event,
    });
  }

  public leaveRoom() {
    this.send({
      type: 'leave_room',
    });
    this.currentRoom = null;
    this.isHost = false;
  }

  public disconnect() {
    this.intentionallyClosed = true;
    if (this.ws) {
      this.leaveRoom();
      this.ws.close();
      this.ws = null;
    }
  }
}

export const pvpClient = new PvpNetworkClient();
