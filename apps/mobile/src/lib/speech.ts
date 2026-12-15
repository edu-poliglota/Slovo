import { VOICES } from '@slovo/core';
import * as Speech from 'expo-speech';

/** Tira o acento tônico (U+0301): algumas vozes leem o sinal de forma estranha. */
const clean = (s: string) => s.normalize('NFD').replace(/́/g, '').normalize('NFC');

let voiceCache: Record<string, string | null> = {};

/** Procura uma voz instalada para o idioma (ex.: ru-RU). null = não há voz desse idioma no aparelho. */
export async function findVoice(lang: string): Promise<string | null> {
  const code = VOICES[lang] ?? lang;
  if (code in voiceCache) return voiceCache[code];
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    const base = code.slice(0, 2).toLowerCase();
    const v = voices.find((x) => x.language?.toLowerCase().replace('_', '-') === code.toLowerCase()) ?? voices.find((x) => x.language?.toLowerCase().startsWith(base));
    voiceCache[code] = v?.identifier ?? null;
  } catch {
    voiceCache[code] = null;
  }
  return voiceCache[code];
}

/** Algumas vozes só aparecem depois de instaladas: limpa o cache para conferir de novo. */
export const resetVoices = () => {
  voiceCache = {};
};

export async function speak(text: string, lang = 'ru', slow = false, onDone?: () => void) {
  Speech.stop();
  const voice = await findVoice(lang);
  Speech.speak(clean(text), {
    language: VOICES[lang] ?? lang,
    ...(voice ? { voice } : {}),
    rate: slow ? 0.6 : 0.95,
    onDone,
    onStopped: onDone,
    onError: onDone,
  });
}

export const stopSpeaking = () => Speech.stop();
