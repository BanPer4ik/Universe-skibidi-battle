import { CharacterId, EnemyId } from '../types/game';

export interface SpriteBounds {
  neckY: number;
  waistY: number;
  torsoLeftX: number;
  torsoRightX: number;
  centerX: number;
}

export interface LoadedSprite {
  canvas: HTMLCanvasElement;
  flashCanvas: HTMLCanvasElement;
  redCanvas: HTMLCanvasElement;
  width: number;
  height: number;
  origWidth: number;
  origHeight: number;
  trimX: number;
  trimY: number;
  bounds: SpriteBounds;
}

export type SpriteKey =
  | CharacterId
  | EnemyId
  | 'gman4_old'
  | 'titan_battle'
  | 'titan_hammer'
  | 'astroufo_broken'
  | 'exec_coil'
  | 'exec_scythe_cross'
  | 'exec_scythe_blade'
  | 'speakerman_knife';

const SPRITE_URLS: Partial<Record<SpriteKey, string>> = {
  videotaper: './assets/aistudio/IMG_20261201_213351_489_6f940939.jpg',
  brute: './assets/aistudio/IMG_20261201_213352_272_ffb132d2.jpg',
  titan: './assets/aistudio/____________322_20261203094247_f58b6479.png',
  titan_battle: './assets/aistudio/____________322_20261203102207_aa9d92e4.png',
  titan_hammer: './assets/aistudio/____________322_20261203094315_83f74e9c.png',
  pcman: './assets/aistudio/____________298_20261202164816_3c069115.png',
  executioner: './assets/aistudio/5226559700260824303_e6e96c16.jpg',
  exec_coil: './assets/aistudio/5224577654458099744_e5c1bb63.jpg',
  exec_scythe_cross: './assets/aistudio/5224577654458099742_90cd27e2.jpg',
  exec_scythe_blade: './assets/aistudio/5226559700260824304_8e5a3402.jpg',
  tvman: './assets/aistudio/5228927339637449076_227ef43c.jpg',
  speakerman: './assets/aistudio/____________317_20261204015507_dbcec288.png',
  speakerman_knife: './assets/aistudio/____________317_20261204020450_a3d6f331.png',
  gman4: './assets/aistudio/gt4_remodel_transparent.png',
  gman4_old: './assets/aistudio/____________316_20261201223208_afab1bde.png',
  scientist: './assets/aistudio/____________300_20261202092043_3ad5846c.png',
  skull: './assets/aistudio/____________293_20261202092106_2246b05c.png',
  detainer: './assets/aistudio/____________296_20261202115429_b9202f15.png',
  astroufo: './assets/aistudio/5226829454271782972_6ae58ca1.jpg',
  astroufo_broken: './assets/aistudio/5226559700260824279_516f8d38.jpg',
};

const BLACK_BG_KEYS = new Set<SpriteKey>([
  'astroufo',
  'astroufo_broken',
  'executioner',
  'exec_coil',
  'exec_scythe_cross',
  'exec_scythe_blade',
  'tvman',
]);

const cache = new Map<string, LoadedSprite>();
const listeners = new Set<() => void>();
let startedLoading = false;

function notifyListeners() {
  for (const cb of listeners) {
    cb();
  }
}

function detectBounds(canvas: HTMLCanvasElement): SpriteBounds {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const fallback: SpriteBounds = {
    neckY: Math.round(h * 0.28),
    waistY: Math.round(h * 0.65),
    torsoLeftX: Math.round(w * 0.34),
    torsoRightX: Math.round(w * 0.66),
    centerX: Math.round(w * 0.5),
  };
  if (!ctx) return fallback;

  const data = ctx.getImageData(0, 0, w, h).data;

  const waistY = Math.round(h * 0.65);

  // Measure the lower-leg band (87%..96% height) where arms and side weapons/claws do not reach.
  // In all blocky sprites, the combined width of both legs aligns with the torso width and centers on the chest & head.
  const legYStart = Math.floor(h * 0.87);
  const legYEnd = Math.floor(h * 0.96);
  const legLefts: number[] = [];
  const legRights: number[] = [];

  for (let y = legYStart; y <= legYEnd; y++) {
    const spans: [number, number][] = [];
    let spanStart = -1;
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 60) {
        if (spanStart === -1) spanStart = x;
      } else if (spanStart !== -1) {
        spans.push([spanStart, x - 1]);
        spanStart = -1;
      }
    }
    if (spanStart !== -1) spans.push([spanStart, w - 1]);

    // Merge spans separated by small gaps (<= 7px, e.g. gap between left & right legs),
    // while ignoring far-separated side weapons (e.g. TV Man's sword separated by ~18px).
    const merged: [number, number][] = [];
    for (const sp of spans) {
      const prev = merged[merged.length - 1];
      if (prev && sp[0] - prev[1] <= 7) {
        prev[1] = sp[1];
      } else {
        merged.push([sp[0], sp[1]]);
      }
    }
    if (merged.length > 0) {
      let best = merged[0];
      let bestScore = -Infinity;
      const midTarget = w * 0.5;
      for (const sp of merged) {
        const spanW = sp[1] - sp[0];
        const centerDist = Math.abs((sp[0] + sp[1]) * 0.5 - midTarget);
        const score = spanW - centerDist * 1.4;
        if (score > bestScore) {
          bestScore = score;
          best = sp;
        }
      }
      if (best[1] > best[0]) {
        legLefts.push(best[0]);
        legRights.push(best[1]);
      }
    }
  }

  let torsoLeftX = fallback.torsoLeftX;
  let torsoRightX = fallback.torsoRightX;
  let centerX = fallback.centerX;

  if (legLefts.length > 0) {
    legLefts.sort((a, b) => a - b);
    legRights.sort((a, b) => a - b);
    torsoLeftX = legLefts[Math.floor(legLefts.length / 2)];
    torsoRightX = legRights[Math.floor(legRights.length / 2)];
    const legMid = (torsoLeftX + torsoRightX) / 2;
    const legSpan = Math.max(10, torsoRightX - torsoLeftX);

    // Snap centerX to the vertical divider seam between the two legs near legMid
    const searchL = Math.max(0, Math.floor(legMid - legSpan * 0.06));
    const searchR = Math.min(w - 1, Math.ceil(legMid + legSpan * 0.06));
    let bestSeamX = Math.round(legMid);
    let darkestScore = Infinity;

    for (let x = searchL; x <= searchR; x++) {
      let lumSum = 0;
      let samples = 0;
      for (let y = legYStart; y <= legYEnd; y += 2) {
        const p = (y * w + x) * 4;
        if (data[p + 3] > 60) {
          lumSum += data[p] + data[p + 1] + data[p + 2];
          samples++;
        }
      }
      if (samples > 0) {
        const avgLum = lumSum / samples;
        // Prefer columns close to legMid with dark seam pixels
        const distPenalty = Math.abs(x - legMid) * 4;
        const score = avgLum + distPenalty;
        if (score < darkestScore) {
          darkestScore = score;
          bestSeamX = x;
        }
      }
    }
    centerX = bestSeamX;
  }

  // Find neckY strictly within [torsoLeftX, torsoRightX] so raised shoulder weapons/cannons
  // outside the torso never bias neckY upward into the head.
  let bestNeckY = fallback.neckY;
  let minRowCount = Infinity;
  let minRowSum = 0;
  let minRowTies = 0;
  const yStart = Math.floor(h * 0.18);
  const yEnd = Math.floor(h * 0.38);
  const neckScanL = Math.max(0, torsoLeftX);
  const neckScanR = Math.min(w - 1, torsoRightX);

  for (let y = yStart; y <= yEnd; y++) {
    let count = 0;
    for (let x = neckScanL; x <= neckScanR; x++) {
      if (data[(y * w + x) * 4 + 3] > 20) count++;
    }
    if (count < minRowCount) {
      minRowCount = count;
      minRowSum = y;
      minRowTies = 1;
      bestNeckY = y;
    } else if (count === minRowCount) {
      minRowSum += y;
      minRowTies++;
      bestNeckY = Math.round(minRowSum / minRowTies);
    }
  }

  return {
    neckY: bestNeckY,
    waistY,
    torsoLeftX,
    torsoRightX,
    centerX,
  };
}

function buildTintCanvas(source: HTMLCanvasElement, fillStyle: string): HTMLCanvasElement {
  const tinted = document.createElement('canvas');
  tinted.width = source.width;
  tinted.height = source.height;
  const tctx = tinted.getContext('2d');
  if (tctx) {
    tctx.drawImage(source, 0, 0);
    tctx.globalCompositeOperation = 'source-atop';
    tctx.fillStyle = fillStyle;
    tctx.fillRect(0, 0, tinted.width, tinted.height);
    tctx.globalCompositeOperation = 'source-over';
  }
  return tinted;
}

function processImageToSprite(img: HTMLImageElement, bgMode: 'white' | 'black' | 'none'): LoadedSprite {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const raw = document.createElement('canvas');
  raw.width = w;
  raw.height = h;
  const ctx = raw.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return {
      canvas: raw,
      flashCanvas: raw,
      redCanvas: raw,
      width: w,
      height: h,
      origWidth: w,
      origHeight: h,
      trimX: 0,
      trimY: 0,
      bounds: detectBounds(raw),
    };
  }

  ctx.drawImage(img, 0, 0);

  if (bgMode !== 'none') {
    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let head = 0;
    let tail = 0;

    const isBgPixel = (idx: number) => {
      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const minC = Math.min(r, g, b);
      const maxC = Math.max(r, g, b);
      if (bgMode === 'white') {
        return minC >= 225 && maxC - minC <= 26;
      }
      return maxC <= 18;
    };

    const enqueue = (x: number, y: number) => {
      if (x < 0 || x >= w || y < 0 || y >= h) return;
      const idx = y * w + x;
      if (visited[idx]) return;
      if (isBgPixel(idx)) {
        visited[idx] = 1;
        queue[tail++] = idx;
      }
    };

    for (let x = 0; x < w; x++) {
      enqueue(x, 0);
      enqueue(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      enqueue(0, y);
      enqueue(w - 1, y);
    }

    while (head < tail) {
      const idx = queue[head++];
      data[idx * 4 + 3] = 0;
      const x = idx % w;
      const y = (idx - x) / w;
      enqueue(x + 1, y);
      enqueue(x - 1, y);
      enqueue(x, y + 1);
      enqueue(x, y - 1);
    }

    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (visited[idx]) continue;
        const p = idx * 4;
        if (data[p + 3] === 0) continue;
        const hasClearedNeighbor =
          visited[idx - 1] || visited[idx + 1] || visited[idx - w] || visited[idx + w];
        if (hasClearedNeighbor) {
          const minC = Math.min(data[p], data[p + 1], data[p + 2]);
          const maxC = Math.max(data[p], data[p + 1], data[p + 2]);
          if (bgMode === 'white' && minC >= 200 && maxC - minC <= 26) {
            data[p + 3] = Math.round(data[p + 3] * 0.35);
          } else if (bgMode === 'black' && maxC <= 30) {
            data[p + 3] = Math.round(data[p + 3] * 0.35);
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }

  const trimmedData = ctx.getImageData(0, 0, w, h).data;
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = trimmedData[(y * w + x) * 4 + 3];
      if (a > 12) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return {
      canvas: raw,
      flashCanvas: buildTintCanvas(raw, 'rgba(255, 255, 255, 0.78)'),
      redCanvas: buildTintCanvas(raw, 'rgba(220, 38, 38, 0.92)'),
      width: w,
      height: h,
      origWidth: w,
      origHeight: h,
      trimX: 0,
      trimY: 0,
      bounds: detectBounds(raw),
    };
  }

  const tw = maxX - minX + 1;
  const th = maxY - minY + 1;
  const trimmed = document.createElement('canvas');
  trimmed.width = tw;
  trimmed.height = th;
  const tctx = trimmed.getContext('2d');
  if (tctx) {
    tctx.drawImage(raw, minX, minY, tw, th, 0, 0, tw, th);
  }

  return {
    canvas: trimmed,
    flashCanvas: buildTintCanvas(trimmed, 'rgba(255, 255, 255, 0.78)'),
    redCanvas: buildTintCanvas(trimmed, 'rgba(220, 38, 38, 0.92)'),
    width: tw,
    height: th,
    origWidth: w,
    origHeight: h,
    trimX: minX,
    trimY: minY,
    bounds: detectBounds(trimmed),
  };
}

export function ensureSpritesLoaded() {
  if (startedLoading || typeof window === 'undefined') return;
  startedLoading = true;

  (Object.entries(SPRITE_URLS) as [SpriteKey, string][]).forEach(([id, url]) => {
    const img = new Image();
    img.onload = () => {
      const isJpg = url.toLowerCase().endsWith('.jpg') || url.toLowerCase().endsWith('.jpeg');
      const bgMode = BLACK_BG_KEYS.has(id) ? 'black' : isJpg ? 'white' : 'none';
      cache.set(id, processImageToSprite(img, bgMode));
      notifyListeners();
    };
    img.src = url;
  });
}

export function getLoadedSprite(id: SpriteKey): LoadedSprite | undefined {
  ensureSpritesLoaded();
  return cache.get(id);
}

export function subscribeSpritesLoaded(cb: () => void): () => void {
  listeners.add(cb);
  ensureSpritesLoaded();
  return () => {
    listeners.delete(cb);
  };
}
