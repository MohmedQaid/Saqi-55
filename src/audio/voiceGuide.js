import { ELEVEN_VOICE_SPRITES } from './elevenVoiceSprites.js';

export const WORKER_LANGUAGES = Object.freeze([
  {
    code: 'en',
    label: 'English',
    nativeLabel: 'English',
    dir: 'ltr',
    bcp47: ['en-AE', 'en-GB', 'en-US', 'en'],
    buildSegments: (mins) => ({
      prefix: 'Open each palm section valve for',
      number: `${mins}`,
      suffix: Number(mins) === 1 ? 'minute today.' : 'minutes today.',
      phonetic: `Open each palm section valve for ${mins} ${Number(mins) === 1 ? 'minute' : 'minutes'} today.`
    })
  },
  {
    code: 'ar',
    label: 'Arabic',
    nativeLabel: 'العربية',
    dir: 'rtl',
    bcp47: ['ar-AE', 'ar-SA', 'ar-001', 'ar'],
    buildSegments: (mins) => {
      const m = Number(mins);
      const isPlural = m >= 3 && m <= 10;
      return {
        prefix: 'افتح محبس كل قسم نخيل لمدة',
        number: `${mins}`,
        suffix: isPlural ? 'دقائق اليوم.' : 'دقيقة اليوم.',
        phonetic: `Iftah mahbas kull qism nakheel limuddat ${mins} ${isPlural ? 'daqaiq' : 'daqiqa'} al-yawm.`
      };
    }
  },
  {
    code: 'ur',
    label: 'Urdu',
    nativeLabel: 'اردو',
    dir: 'rtl',
    bcp47: ['ur-PK', 'ur-IN', 'ur', 'hi-IN'],
    buildSegments: (mins) => ({
      prefix: 'آج ہر کھجور سیکشن کا والو',
      number: `${mins}`,
      suffix: 'منٹ کے لیے کھولیں۔',
      fallbackDevanagari: [
        'आज हर खजूर सेक्शन का वाल्व',
        `${mins}`,
        'मिनट के लिए खोलें।'
      ],
      phonetic: `Aaj har khajoor section ka valve ${mins} minute ke liye kholein.`
    })
  },
  {
    code: 'hi',
    label: 'Hindi',
    nativeLabel: 'हिन्दी',
    dir: 'ltr',
    bcp47: ['hi-IN', 'hi'],
    buildSegments: (mins) => ({
      prefix: 'आज हर खजूर सेक्शन का वाल्व',
      number: `${mins}`,
      suffix: 'मिनट के लिए खोलें।',
      phonetic: `Aaj har khajoor section ka valve ${mins} minute ke liye kholein.`
    })
  },
  {
    code: 'bn',
    label: 'Bengali',
    nativeLabel: 'বাংলা',
    dir: 'ltr',
    bcp47: ['bn-BD', 'bn-IN', 'bn'],
    buildSegments: (mins) => ({
      prefix: 'আজ প্রতিটি খেজুর সেকশনের ভালভ',
      number: `${mins}`,
      suffix: 'মিনিটের জন্য খুলুন।',
      phonetic: `Aaj protiti khejur section-er valve ${mins} minute-er jonno khulun.`
    })
  }
]);

export function getLanguageConfig(langCode = 'en') {
  return WORKER_LANGUAGES.find((l) => l.code === langCode) || WORKER_LANGUAGES[0];
}

export function formatVoiceCommandText(langCode, minutes) {
  const cfg = getLanguageConfig(langCode);
  const segs = cfg.buildSegments(minutes);
  return {
    ...cfg,
    ...segs,
    fullText: `${segs.prefix} ${segs.number} ${segs.suffix}`
  };
}

let sharedAudioCtx = null;
const rawAudioBytesCache = new Map();
const decodedSpriteCache = new Map();
let activeAbort = null;

function getVoiceAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function base64ToUint8Array(b64) {
  const binary = atob(b64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function getSpriteBytes(langCode, src) {
  if (rawAudioBytesCache.has(langCode)) {
    return rawAudioBytesCache.get(langCode);
  }
  const bundledB64 =
    typeof window !== 'undefined' ? window.__SAQI55_VOICE_B64__?.[langCode] : null;
  if (bundledB64) {
    const bytes = base64ToUint8Array(bundledB64);
    rawAudioBytesCache.set(langCode, bytes);
    return bytes;
  }
  if (typeof fetch === 'function') {
    const candidates = [src, `/assets/audio/voice-${langCode}.mp3`];
    for (const url of candidates) {
      try {
        const response = await fetch(url);
        if (response.ok) {
          const ab = await response.arrayBuffer();
          const bytes = new Uint8Array(ab);
          rawAudioBytesCache.set(langCode, bytes);
          return bytes;
        }
      } catch {}
    }
  }
  return null;
}

async function loadDecodedSpriteBuffer(ctx, langCode, src) {
  if (decodedSpriteCache.has(langCode)) {
    return decodedSpriteCache.get(langCode);
  }
  const bytes = await getSpriteBytes(langCode, src);
  if (!bytes || !ctx) return null;
  const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const audioBuf = await new Promise((resolve, reject) => {
    const p = ctx.decodeAudioData(
      copy,
      (decoded) => resolve(decoded),
      (err) => reject(err)
    );
    if (p && typeof p.then === 'function') {
      p.then(resolve, reject);
    }
  });
  decodedSpriteCache.set(langCode, audioBuf);
  return audioBuf;
}

function resolveNumberSlices(langCode, roundedMinutes, segments) {
  const clamped = Math.max(1, Math.min(99, roundedMinutes));
  if (segments[`n${clamped}`]) {
    return [segments[`n${clamped}`]];
  }
  if (langCode === 'en' && clamped >= 26 && clamped <= 29 && segments.n20 && segments[`n${clamped - 20}`]) {
    return [segments.n20, segments[`n${clamped - 20}`]];
  }
  const nearest = Math.min(25, Math.max(1, clamped));
  return segments[`n${nearest}`] ? [segments[`n${nearest}`]] : [];
}

function buildScheduledSlices(langCode, roundedMinutes, segments) {
  let suffixKey = 'suffix';
  if (langCode === 'en' && roundedMinutes === 1) {
    suffixKey = 'suffix_one';
  } else if (langCode === 'ar' && roundedMinutes >= 3 && roundedMinutes <= 10) {
    suffixKey = 'suffix_plural';
  }
  const prefixSlice = segments.prefix;
  const numSlices = resolveNumberSlices(langCode, roundedMinutes, segments);
  const suffixSlice = segments[suffixKey] || segments.suffix;
  if (!prefixSlice || numSlices.length === 0 || !suffixSlice) return null;

  const list = [{ segIndex: 0, slice: prefixSlice }];
  for (const ns of numSlices) {
    list.push({ segIndex: 1, slice: ns });
  }
  list.push({ segIndex: 2, slice: suffixSlice });
  return list;
}

async function playElevenSpriteWebAudio(ctx, langCode, roundedMinutes, token, onSegmentChange) {
  const sprite = ELEVEN_VOICE_SPRITES[langCode];
  if (!sprite || !ctx) return false;
  const plan = buildScheduledSlices(langCode, roundedMinutes, sprite.segments);
  if (!plan) return false;

  if (ctx.state === 'suspended') {
    await ctx.resume().catch(() => {});
  }

  const buffer = await loadDecodedSpriteBuffer(ctx, langCode, sprite.src);
  if (!buffer || token.aborted) return Boolean(buffer);
  if (typeof window !== 'undefined') {
    window.__SAQI55_LAST_VOICE_ENGINE__ = 'elevenlabs_webaudio';
  }

  return new Promise((resolve) => {
    const activeNodes = [];
    const timers = [];
    let settled = false;

    const cleanupAndResolve = (ok) => {
      if (settled) return;
      settled = true;
      for (const t of timers) clearTimeout(t);
      for (const n of activeNodes) {
        try {
          n.source.stop();
        } catch {}
        try {
          n.source.disconnect();
          n.gain.disconnect();
        } catch {}
      }
      token.stopCurrent = null;
      resolve(ok);
    };

    token.stopCurrent = () => cleanupAndResolve(true);

    const baseTime = ctx.currentTime + 0.025;
    let cursor = 0;

    for (let i = 0; i < plan.length; i++) {
      const { segIndex, slice } = plan[i];
      const [offsetSec, durSec] = slice;
      const startAt = baseTime + cursor;
      const ramp = Math.min(0.014, durSec * 0.15);

      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffer;

      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(1.0, startAt + ramp);
      gain.gain.setValueAtTime(1.0, Math.max(startAt + ramp, startAt + durSec - ramp));
      gain.gain.linearRampToValueAtTime(0.0001, startAt + durSec);

      source.connect(gain);
      gain.connect(ctx.destination);
      source.start(startAt, offsetSec, durSec);
      activeNodes.push({ source, gain });

      const uiDelayMs = Math.max(0, Math.round((cursor + 0.01) * 1000));
      timers.push(
        setTimeout(() => {
          if (!token.aborted && !settled) {
            onSegmentChange(segIndex);
          }
        }, uiDelayMs)
      );

      if (i === plan.length - 1) {
        source.onended = () => cleanupAndResolve(true);
      }

      const gap = i < plan.length - 1 && plan[i + 1].segIndex === segIndex ? 0.02 : 0.055;
      cursor += durSec + gap;
    }

    timers.push(setTimeout(() => cleanupAndResolve(true), Math.ceil((cursor + 0.35) * 1000)));
  });
}

async function playElevenSpriteBlobAudio(langCode, roundedMinutes, token, onSegmentChange) {
  if (typeof Audio === 'undefined' || typeof Blob === 'undefined') return false;
  const sprite = ELEVEN_VOICE_SPRITES[langCode];
  if (!sprite) return false;
  const plan = buildScheduledSlices(langCode, roundedMinutes, sprite.segments);
  if (!plan) return false;

  const bytes = await getSpriteBytes(langCode, sprite.src);
  if (!bytes || token.aborted) return false;

  const blobUrl = URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' }));
  try {
    const audio = new Audio(blobUrl);
    audio.preload = 'auto';
    await new Promise((resolve) => {
      if (audio.readyState >= 2) {
        resolve();
        return;
      }
      audio.addEventListener('canplaythrough', resolve, { once: true });
      audio.addEventListener('loadeddata', resolve, { once: true });
      audio.addEventListener('error', resolve, { once: true });
      setTimeout(resolve, 800);
      audio.load();
    });

    for (let idx = 0; idx < plan.length; idx++) {
      if (token.aborted) return true;
      const { segIndex, slice } = plan[idx];
      const [offsetSec, durSec] = slice;
      onSegmentChange(segIndex);

      await new Promise((resolve) => {
        let done = false;
        let tid = null;
        const finish = () => {
          if (!done) {
            done = true;
            if (tid) clearTimeout(tid);
            audio.pause();
            token.stopCurrent = null;
            resolve();
          }
        };
        token.stopCurrent = finish;
        audio.currentTime = offsetSec;
        const p = audio.play();
        if (p && typeof p.catch === 'function') p.catch(finish);
        tid = setTimeout(() => {
          audio.pause();
          setTimeout(finish, 45);
        }, Math.max(80, Math.round(durSec * 1000)));
      });
    }
    return true;
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

export function stopVoiceCommand() {
  if (activeAbort) {
    activeAbort.aborted = true;
    if (typeof activeAbort.stopCurrent === 'function') {
      activeAbort.stopCurrent();
    }
    activeAbort = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  }
}

export async function speakValveCommand({
  langCode = 'en',
  minutes = 11,
  onSegmentChange = () => {}
} = {}) {
  stopVoiceCommand();
  const token = { aborted: false, stopCurrent: null };
  activeAbort = token;

  const ctx = getVoiceAudioContext();
  const roundedMinutes = Math.max(1, Math.round(Number(minutes) || 1));

  if (ELEVEN_VOICE_SPRITES[langCode]) {
    let played = false;
    try {
      played = await playElevenSpriteWebAudio(ctx, langCode, roundedMinutes, token, onSegmentChange);
    } catch {
      played = false;
    }

    if (!played && !token.aborted) {
      try {
        played = await playElevenSpriteBlobAudio(langCode, roundedMinutes, token, onSegmentChange);
      } catch {
        played = false;
      }
    }

    if (played) {
      if (!token.aborted) {
        onSegmentChange('done');
      }
      return;
    }
  }

  window.__SAQI55_LAST_VOICE_ENGINE__ = 'speechSynthesis';
  const cmd = formatVoiceCommandText(langCode, roundedMinutes);
  const spokenParts = [cmd.prefix, cmd.number, cmd.suffix];
  for (let idx = 0; idx < spokenParts.length; idx++) {
    if (token.aborted) return;
    onSegmentChange(idx);
    await new Promise((r) => setTimeout(r, idx === 1 ? 650 : 950));
  }
  if (!token.aborted) {
    onSegmentChange('done');
  }
}
