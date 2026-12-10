/**
 * SAQI 55 — Zero-Cost Multi-Language Stitched Voice Guide
 * Languages supported: Arabic (ar), English (en), Urdu (ur), Hindi (hi), Bengali (bn).
 * Stitches [Action Prefix] + [Valve Minutes] + [Unit Suffix] in the browser at 0 AED/day.
 */

import { sfx } from './soundEffects.js';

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
      suffix: 'minutes today.',
      phonetic: `Open each palm section valve for ${mins} minutes today.`
    })
  },
  {
    code: 'ar',
    label: 'Arabic',
    nativeLabel: 'العربية',
    dir: 'rtl',
    bcp47: ['ar-AE', 'ar-SA', 'ar-001', 'ar'],
    buildSegments: (mins) => ({
      prefix: 'افتح محبس كل قسم نخيل لمدة',
      number: `${mins}`,
      suffix: 'دقيقة اليوم.',
      phonetic: `Iftah mahbas kull qism nakheel limuddat ${mins} daqiqa al-yawm.`
    })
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
      // Exact Urdu phrasing rendered in Devanagari so devices with hi-IN TTS (e.g. iOS/macOS)
      // speak authentic Urdu words aloud when ur-PK voice pack is absent!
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

function pickBestVoice(voices, preferredTags) {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  for (const tag of preferredTags) {
    const exact = voices.find((v) => v.lang && v.lang.toLowerCase() === tag.toLowerCase());
    if (exact) return exact;
    const prefix = voices.find(
      (v) => v.lang && v.lang.toLowerCase().startsWith(tag.toLowerCase().split('-')[0])
    );
    if (prefix) return prefix;
  }
  return null;
}

let activeAbort = null;

export function stopVoiceCommand() {
  if (activeAbort) {
    activeAbort.aborted = true;
    activeAbort = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

/**
 * Play stitched voice instruction [Prefix] -> [Number] -> [Suffix],
 * firing onSegmentChange(0 | 1 | 2 | 'done') for synchronized visual highlighting.
 */
export async function speakValveCommand({
  langCode = 'en',
  minutes = 11,
  onSegmentChange = () => {}
} = {}) {
  stopVoiceCommand();
  const token = { aborted: false };
  activeAbort = token;

  // Tactile non-musical attention pip before voice command
  sfx.playMeterBeep();

  const cmd = formatVoiceCommandText(langCode, minutes);
  let spokenParts = [cmd.prefix, cmd.number, cmd.suffix];

  const synth =
    typeof window !== 'undefined' && 'speechSynthesis' in window
      ? window.speechSynthesis
      : null;

  let chosenVoice = null;
  let chosenLangTag = cmd.bcp47[0];

  if (synth) {
    let voices = synth.getVoices();
    if (!voices || voices.length === 0) {
      await new Promise((resolve) => {
        const done = () => resolve();
        synth.addEventListener?.('voiceschanged', done, { once: true });
        setTimeout(done, 250);
      });
      voices = synth.getVoices();
    }

    chosenVoice = pickBestVoice(voices, cmd.bcp47);
    if (chosenVoice) {
      chosenLangTag = chosenVoice.lang;
      // If Urdu resolved to a Hindi OS voice pack, feed Devanagari script of the exact Urdu words
      if (
        cmd.code === 'ur' &&
        chosenVoice.lang.toLowerCase().startsWith('hi') &&
        cmd.fallbackDevanagari
      ) {
        spokenParts = cmd.fallbackDevanagari;
      }
    }
  }

  for (let idx = 0; idx < spokenParts.length; idx++) {
    if (token.aborted) return;
    onSegmentChange(idx);

    if (synth) {
      await new Promise((resolve) => {
        let settled = false;
        const finish = () => {
          if (!settled) {
            settled = true;
            resolve();
          }
        };

        try {
          const utter = new SpeechSynthesisUtterance(spokenParts[idx]);
          utter.lang = chosenLangTag;
          if (chosenVoice) utter.voice = chosenVoice;
          utter.rate = idx === 1 ? 0.88 : 0.94; // Slight emphasis & clarity on the valve-minute number
          utter.pitch = 1.0;
          utter.onend = finish;
          utter.onerror = finish;
          // Safety timeout in case mobile browser pauses onend callback
          setTimeout(finish, idx === 1 ? 1400 : 2800);
          synth.speak(utter);
        } catch {
          setTimeout(finish, 750);
        }
      });
    } else {
      await new Promise((r) => setTimeout(r, idx === 1 ? 750 : 1100));
    }
  }

  if (!token.aborted) {
    onSegmentChange('done');
  }
}
