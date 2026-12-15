// Lembrete diário ou semanal. Agenda as próximas datas uma a uma (14 avisos):
// assim o aviso de hoje some quando você já estudou, e o texto diz quantas palavras esperam.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { buildSession, dayKey } from '@slovo/core';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { store } from './store';

export type ReminderMode = 'off' | 'daily' | 'weekly';
export interface ReminderSettings {
  mode: ReminderMode;
  /** 0 = domingo … 6 = sábado (só no semanal) */
  days: number[];
  hour: number;
  minute: number;
}
export const DEFAULT_REMINDER: ReminderSettings = { mode: 'off', days: [1, 3, 5], hour: 19, minute: 0 };
export const WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
export const WEEKDAY_NAMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

const KEY = 'slovo:reminder';
const CHANNEL_ID = 'slovo-lembrete';
const AHEAD = 14;

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

export async function getReminder(): Promise<ReminderSettings> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? { ...DEFAULT_REMINDER, ...(JSON.parse(raw) as ReminderSettings) } : DEFAULT_REMINDER;
  } catch {
    return DEFAULT_REMINDER;
  }
}

export function describeReminder(r: ReminderSettings): string {
  const t = `${String(r.hour).padStart(2, '0')}:${String(r.minute).padStart(2, '0')}`;
  if (r.mode === 'daily') return `diário às ${t}`;
  if (r.mode === 'weekly') {
    const names = [...r.days].sort().map((d) => WEEKDAY_NAMES[d].slice(0, 3));
    return `${names.join(', ')} às ${t}`;
  }
  return 'desligado';
}

async function permission() {
  const cur = await Notifications.getPermissionsAsync();
  if (cur.status === 'granted') return true;
  return (await Notifications.requestPermissionsAsync()).status === 'granted';
}

/** Salva e agenda. Devolve false se a pessoa não deu permissão de notificação. */
export async function saveReminder(r: ReminderSettings): Promise<boolean> {
  await AsyncStorage.setItem(KEY, JSON.stringify(r));
  if (Platform.OS === 'web') return true;
  if (r.mode !== 'off' && !(await permission())) return false;
  await reschedule(r);
  return true;
}

/** Refaz a agenda (chamado ao abrir o app e ao terminar uma sessão). */
export async function reschedule(given?: ReminderSettings) {
  if (Platform.OS === 'web') return;
  const r = given ?? (await getReminder());
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (r.mode === 'off') return;
    if ((await Notifications.getPermissionsAsync()).status !== 'granted') return;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, { name: 'Lembrete de estudo', importance: AndroidImportance.HIGH });
    }
    const now = new Date();
    const studiedToday = store.studyDays.includes(dayKey(now));
    const opt = { size: store.settings.sessionSize, maxNew: store.settings.maxNew, listIds: store.settings.listIds };
    let scheduled = 0;
    for (let i = 0; i < 60 && scheduled < AHEAD; i++) {
      const at = new Date(now);
      at.setDate(now.getDate() + i);
      at.setHours(r.hour, r.minute, 0, 0);
      if (at <= now) continue;
      if (i === 0 && studiedToday) continue;
      if (r.mode === 'weekly' && !r.days.includes(at.getDay())) continue;
      const n = buildSession(store.words, store.reviews, at, opt).length;
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Hora do Slovo',
          body: n > 0 ? `${n} ${n === 1 ? 'palavra esperando' : 'palavras esperando'} revisão. Poucos minutos bastam.` : 'Que tal rever suas palavras de russo hoje?',
          sound: 'default',
          data: { kind: 'study' },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}) },
      });
      scheduled++;
    }
  } catch {
    // Sem permissão ou erro do sistema: o app segue normal.
  }
}
