/**
 * Server-side push through the Expo push service.
 *
 * Flow:
 *   1. The app registers its Expo push token (registerPushToken mutation).
 *   2. When something worth telling the owner happens, sendPush() POSTs the
 *      messages to Expo, which answers with one "ticket" per message.
 *   3. Expo then hands each message to APNs or FCM. Whether that worked is in a
 *      "receipt", fetched later with the ticket ids.
 *   4. A DeviceNotRegistered error (in a ticket or a receipt) means the app was
 *      uninstalled or notifications were turned off: that token is dropped.
 *
 * Expo recommends checking receipts about 15 minutes after sending; the delay is
 * shorter here (PUSH_RECEIPT_DELAY_MS) so the demo shows the whole cycle.
 */

const SEND_URL = 'https://exp.host/--/api/v2/push/send';
const RECEIPTS_URL = 'https://exp.host/--/api/v2/push/getReceipts';
const RECEIPT_DELAY_MS = Number(process.env.PUSH_RECEIPT_DELAY_MS ?? 60_000);

/** Expo push tokens look like ExponentPushToken[xxxx] (or ExpoPushToken[xxxx]). */
const EXPO_TOKEN = /^Expo(nent)?PushToken\[[\w-]+\]$/;

export type PushMessage = {
  title: string;
  body: string;
  /** Opened when the notification is tapped (see useNotificationLinks in the app). */
  url: string;
};

type Ticket = { status: 'ok'; id: string } | { status: 'error'; message: string; details?: { error?: string } };
type Receipt = { status: 'ok' } | { status: 'error'; message: string; details?: { error?: string } };

const tokens = new Set<string>();

export function isExpoPushToken(token: string): boolean {
  return EXPO_TOKEN.test(token);
}

export function registerToken(token: string): void {
  tokens.add(token);
  log(`registered ${mask(token)} (${tokens.size} device(s))`);
}

export function unregisterToken(token: string): void {
  if (tokens.delete(token)) log(`unregistered ${mask(token)}`);
}

/** Fire-and-forget: a push failure must never fail the mutation that triggered it. */
export function sendPush(message: PushMessage): void {
  if (tokens.size === 0) return;
  void deliver([...tokens], message).catch((error: unknown) => log(`send failed: ${String(error)}`));
}

async function deliver(to: string[], message: PushMessage): Promise<void> {
  const payload = to.map((token) => ({
    to: token,
    title: message.title,
    body: message.body,
    data: { url: message.url },
    sound: 'default',
    channelId: 'appointment-reminders', // created by the app (src/notifications)
  }));

  const response = await postJson(SEND_URL, payload);
  const tickets = (response as { data?: Ticket[] }).data ?? [];

  const receiptIds: string[] = [];
  const tokenForReceipt = new Map<string, string>();
  tickets.forEach((ticket, i) => {
    const token = to[i];
    if (ticket.status === 'ok') {
      receiptIds.push(ticket.id);
      tokenForReceipt.set(ticket.id, token);
    } else {
      handleError(token, ticket.message, ticket.details?.error);
    }
  });
  log(`sent "${message.title}" to ${to.length} device(s); ${receiptIds.length} accepted`);

  if (receiptIds.length > 0) {
    setTimeout(() => void checkReceipts(receiptIds, tokenForReceipt), RECEIPT_DELAY_MS).unref();
  }
}

async function checkReceipts(ids: string[], tokenForReceipt: Map<string, string>): Promise<void> {
  try {
    const response = await postJson(RECEIPTS_URL, { ids });
    const receipts = (response as { data?: Record<string, Receipt> }).data ?? {};
    for (const [id, receipt] of Object.entries(receipts)) {
      if (receipt.status === 'error') {
        handleError(tokenForReceipt.get(id), receipt.message, receipt.details?.error);
      }
    }
    log(`receipts checked: ${Object.keys(receipts).length} of ${ids.length} available`);
  } catch (error) {
    log(`receipt check failed: ${String(error)}`);
  }
}

function handleError(token: string | undefined, message: string, code: string | undefined): void {
  log(`delivery error ${code ?? ''}: ${message}`);
  if (code === 'DeviceNotRegistered' && token) unregisterToken(token);
}

async function postJson(url: string, body: unknown): Promise<unknown> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} from ${url}`);
  return response.json();
}

/** Tokens are credentials for sending to someone's phone; never log them in full. */
function mask(token: string): string {
  return token.replace(/\[(.{4}).*\]/, '[$1…]');
}

function log(text: string): void {
  console.log(`[push] ${text}`);
}
