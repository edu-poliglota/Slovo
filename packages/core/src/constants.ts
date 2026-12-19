export const APP_NAME = 'Slovo';
export const APP_VERSION = '1.0.5';
export const CREDIT = 'Desenvolvido por Eduardo Garcia - 2026';
export const CREDIT_URL = 'https://linkedin.com/in/edugarcya/';
export const SLOGAN_PT = 'Uma palavra por vez, para sempre.';
export const SLOGAN_EN = 'One word at a time, for good.';

/**
 * Backend do Lovable Cloud (mesmo banco do site). Preencha com o que o Lovable mostrar
 * no prompt 6. A chave publicável pode ficar no código; a segurança vem do RLS.
 * Vazios = o app funciona só no modo sem conta.
 */
export const SUPABASE_URL = 'https://c--15e7df1f-60df-41ca-9807-9e8938a9d1ae-prod.lovable.cloud';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_H0K1-OGOVOntLhMSo7f2RA_nZV7eQcu';
/** Site do Slovo (Lovable): importar listas e entrar com Google pelo app. */
export const SITE_URL = 'https://slovo-studio.lovable.app';

/** Repositório público onde cada versão do APK é publicada (o app consulta o último release). */
export const RELEASES_REPO = 'edu-poliglota/slovo-releases';

/** Voz do aparelho para cada idioma das listas. */
export const VOICES: Record<string, string> = { ru: 'ru-RU', en: 'en-US', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', it: 'it-IT', uk: 'uk-UA' };
export const LANG_NAMES: Record<string, string> = { ru: 'Russo', en: 'Inglês', es: 'Espanhol', fr: 'Francês', de: 'Alemão', it: 'Italiano', uk: 'Ucraniano' };

/** Línguas que dá para escolher no app (primeira tela depois do login). */
export const STUDY_LANGS = [
  { code: 'ru', name: 'Russo', native: 'Русский', flag: '🇷🇺', hello: 'Приве́т! Как дела́?' },
  { code: 'de', name: 'Alemão', native: 'Deutsch', flag: '🇩🇪', hello: 'Hallo! Wie geht es dir?' },
  { code: 'en', name: 'Inglês', native: 'English', flag: '🇬🇧', hello: 'Hello! How are you?' },
] as const;
export type StudyLang = (typeof STUDY_LANGS)[number]['code'];
export const studyLang = (code: string | null | undefined) => STUDY_LANGS.find((l) => l.code === code) ?? STUDY_LANGS[0];
