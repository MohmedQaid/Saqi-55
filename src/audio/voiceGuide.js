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
      // Devanagari transliteration of the Urdu phrase for devices that only ship hi-IN TTS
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
    } catch {}
  }
}

export async function speakValveCommand({
  langCode = 'en',
  minutes = 11,
  onSegmentChange = () => {}
} = {}) {
  stopVoiceCommand();
  const token = { aborted: false };
  activeAbort = token;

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
          utter.rate = idx === 1 ? 0.88 : 0.94;
          utter.pitch = 1.0;
          utter.onend = finish;
          utter.onerror = finish;
          // Fallback timer for mobile browsers that drop SpeechSynthesis onend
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
