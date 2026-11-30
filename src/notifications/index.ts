/**
 * Push and local notifications with expo-notifications.
 *
 * - Local notifications (scheduled on the device) work in a development build
 *   with no server and no credentials. The appointment reminder uses these.
 * - Remote push needs a physical device, an EAS project id, and credentials:
 *   an APNs key for iOS and a Firebase (FCM v1) service account for Android.
 *   registerForPushAsync() returns the Expo push token your backend would store.
 * - Every notification carries `data.url`. Tapping it navigates there, which is
 *   how push ties into deep linking.
 *
 * Nothing here runs on web: every function is a no-op there.
 */
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import type { Appointment } from '@/api/hooks';
import { toAppPath } from '@/auth/pending-link';
import { formatDateTime, reasonLabel } from '@/lib/format';
import { track } from '@/monitoring/analytics';

const isWeb = Platform.OS === 'web';
const REMINDER_CHANNEL = 'appointment-reminders';

/** Call once at startup: decides how a notification behaves while the app is open. */
export function configureNotifications() {
  if (isWeb) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

async function ensureChannel() {
  // Android 8+ requires a channel. On Android 13+ the permission prompt only
  // appears after at least one channel exists, so create it before asking.
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, {
    name: 'Appointment reminders',
    // eslint-disable-next-line import/namespace -- re-exported through `export *`, which this rule cannot follow
    importance: Notifications.AndroidImportance.HIGH,
  });
}

export async function ensureNotificationPermission(): Promise<boolean> {
  if (isWeb) return false;
  await ensureChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

export type PushRegistration = { ok: true; token: string } | { ok: false; reason: string };

export async function registerForPushAsync(): Promise<PushRegistration> {
  if (isWeb) return { ok: false, reason: 'Push is not set up for the web preview.' };
  if (!Device.isDevice) {
    return { ok: false, reason: 'Remote push needs a physical device.' };
  }
  if (!(await ensureNotificationPermission())) {
    return { ok: false, reason: 'Notification permission was not granted.' };
  }
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) {
    return { ok: false, reason: 'No EAS project id yet. Run "eas init" first (see docs/release.md).' };
  }
  try {
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    return { ok: true, token: data };
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? e.message : 'Could not get a push token.' };
  }
}

/** Schedules a local reminder. Pass `inSeconds` to demo it without waiting for the real time. */
export async function scheduleAppointmentReminder(
  appointment: Appointment,
  options: { inSeconds?: number } = {},
): Promise<string | null> {
  if (!(await ensureNotificationPermission())) return null;

  const oneHourBefore = new Date(new Date(appointment.startsAt).getTime() - 60 * 60 * 1000);
  const trigger: Notifications.NotificationTriggerInput =
    options.inSeconds !== undefined
      ? {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: options.inSeconds,
          channelId: REMINDER_CHANNEL,
        }
      : {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: oneHourBefore,
          channelId: REMINDER_CHANNEL,
        };

  if (options.inSeconds === undefined && oneHourBefore.getTime() <= Date.now()) return null;

  track('reminder_scheduled', { test: options.inSeconds !== undefined });
  return Notifications.scheduleNotificationAsync({
    content: {
      title: `${appointment.pet.name}: ${reasonLabel(appointment.reason)}`,
      body: `${formatDateTime(appointment.startsAt, appointment.clinic.timeZone)} at ${appointment.clinic.name}`,
      data: { url: `/appointment/${appointment.id}` },
    },
    trigger,
  });
}

function openFromNotification(response: Notifications.NotificationResponse | null | undefined) {
  const url = response?.notification.request.content.data?.url;
  if (typeof url !== 'string') return;
  const path = toAppPath(url);
  track('deep_link_opened', { path, source: 'notification' });
  router.push(path as Href);
}

/** Mount once inside the signed-in area: opens the linked screen when a notification is tapped. */
export function useNotificationLinks() {
  useEffect(() => {
    if (isWeb) return;
    // Covers the case where a tap launched the app from a killed state.
    openFromNotification(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(openFromNotification);
    return () => subscription.remove();
  }, []);
}
