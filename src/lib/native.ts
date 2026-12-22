import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Preferences } from '@capacitor/preferences';

/** What native-shell/index.html renders without a connection. Already localized. */
export type OfflinePlan = {
  lang: string;
  heading: string;
  notice: string;
  retry: string;
  sections: { title: string; items: { title: string; detail: string; note: string }[] }[];
};

// native-shell/index.html reads the same key.
const OFFLINE_PLAN_KEY = 'offline-plan';
const REMINDER_ID = 1;

/** True only inside the iPhone app; browsers and the Android TWA get false. */
export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

export async function saveOfflinePlan(plan: OfflinePlan): Promise<void> {
  // `url` is where "Try again" goes once the phone is back online.
  const value = JSON.stringify({ ...plan, url: window.location.href });
  await Preferences.set({ key: OFFLINE_PLAN_KEY, value });
}

/** The "HH:MM" of the scheduled daily reminder, or null when there is none. */
export async function getReminder(): Promise<string | null> {
  const { notifications } = await LocalNotifications.getPending();
  return notifications.find((n) => n.id === REMINDER_ID)?.extra?.time ?? null;
}

/** Returns false when the user refused notifications. */
export async function setReminder(time: string, title: string, body: string): Promise<boolean> {
  const { display } = await LocalNotifications.requestPermissions();
  if (display !== 'granted') return false;
  const [hour, minute] = time.split(':').map(Number);
  await LocalNotifications.schedule({
    notifications: [
      { id: REMINDER_ID, title, body, schedule: { on: { hour, minute } }, extra: { time } },
    ],
  });
  return true;
}

export async function cancelReminder(): Promise<void> {
  await LocalNotifications.cancel({ notifications: [{ id: REMINDER_ID }] });
}

/** Logging out or deleting the account must not leave the plan on the phone. */
export async function clearNativeData(): Promise<void> {
  if (!isNativeApp()) return;
  await Promise.all([Preferences.remove({ key: OFFLINE_PLAN_KEY }), cancelReminder()]);
}
