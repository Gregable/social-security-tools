/**
 * Sending benefit estimates back to Retirement Chartplotter with postMessage.
 *
 * Chartplotter opens ssa.tools with window.open() and keeps the window
 * handle. Its link carries, in the hash:
 *
 *   #integration=retirementchartplotter.com&returnOrigin=<origin>
 *     &requestId=<id>&expiresAt=<deadline>
 *
 * The values must be URL-encoded: a raw "+" in a timestamp offset reads as a
 * space and the hand-off is ignored.
 *
 * When the person chooses to send, ssa.tools posts a message to
 * window.opener with the return origin as the exact target origin (never
 * "*"). Chartplotter checks that the message came from https://ssa.tools and
 * from the window it opened, then validates the values. It answers with an
 * acknowledgment carrying the same request ID, meaning "received for
 * review", not "applied to the plan".
 *
 * The request ID and expiry are opaque: ssa.tools only echoes them so
 * Chartplotter can match the response to its import attempt and enforce its
 * own deadline. Neither is a security check; the origin and window checks on
 * both sides are.
 */

import type { RcpHousehold, RcpPerson } from './retirement-chartplotter';

/** The only origins ssa.tools will post estimates to. */
export const RCP_RETURN_ORIGINS: readonly string[] = [
  'https://www.retirementchartplotter.com',
  'https://plus.retirementchartplotter.com',
];

/** What Chartplotter passed when it opened ssa.tools. */
export interface RcpHandoff {
  readonly returnOrigin: string;
  readonly requestId: string;
  readonly expiresAt: string;
}

export interface RcpEstimatePerson {
  /** Calendar birth date, YYYY-MM-DD. */
  readonly dateOfBirth: string;
  /** Gross monthly PIA in whole dollars of benefitDollarYear. */
  readonly pia: number;
  /**
   * The claim month, YYYY-MM, moved into the months Chartplotter accepts
   * (see rcpClaim). For someone already receiving benefits, the original
   * claim month.
   */
  readonly claimMonth: string;
}

export interface RcpEstimatesMessage {
  readonly type: 'ssa-tools-benefit-estimates';
  readonly version: 1;
  readonly requestId: string;
  readonly expiresAt: string;
  readonly benefitBasis: 'current-dollars';
  readonly benefitDollarYear: number;
  /** The primary person (higher earner) first, then any spouse. */
  readonly people:
    | readonly [RcpEstimatePerson]
    | readonly [RcpEstimatePerson, RcpEstimatePerson];
}

const ACK_TYPE = 'ssa-tools-benefit-estimates-received';

/** How long to wait for Chartplotter's acknowledgment. */
export const RCP_ACK_TIMEOUT_MS = 5000;

const STORAGE_KEY = 'rcpHandoff';

/**
 * Request IDs and expiries come from a link anyone can craft and are stored
 * and sent back, so anything but a plain token is rejected: letters, digits
 * and the punctuation of UUIDs and ISO 8601 timestamps, up to 128 characters.
 */
const TOKEN = /^[A-Za-z0-9._:+-]{1,128}$/;

function isToken(value: unknown): value is string {
  return typeof value === 'string' && TOKEN.test(value);
}

function validHandoff(
  returnOrigin: unknown,
  requestId: unknown,
  expiresAt: unknown
): RcpHandoff | null {
  if (typeof returnOrigin !== 'string') return null;
  if (!RCP_RETURN_ORIGINS.includes(returnOrigin)) return null;
  if (!isToken(requestId) || !isToken(expiresAt)) return null;
  return { returnOrigin, requestId, expiresAt };
}

/** The hand-off in a location hash, or null if absent or invalid. */
export function parseRcpHandoff(hash: string): RcpHandoff | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  return validHandoff(
    params.get('returnOrigin'),
    params.get('requestId'),
    params.get('expiresAt')
  );
}

type HandoffStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function saveRcpHandoff(
  handoff: RcpHandoff,
  storage: HandoffStorage
): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(handoff));
}

export function loadRcpHandoff(storage: HandoffStorage): RcpHandoff | null {
  const raw = storage.getItem(STORAGE_KEY);
  if (raw === null) return null;
  try {
    const stored = JSON.parse(raw);
    return validHandoff(
      stored?.returnOrigin,
      stored?.requestId,
      stored?.expiresAt
    );
  } catch {
    return null;
  }
}

function estimatePerson(p: RcpPerson): RcpEstimatePerson {
  const month = String(p.claim.month.monthIndex() + 1).padStart(2, '0');
  return {
    dateOfBirth: p.recipient.birthdate.layBirthdateIsoString(),
    pia: p.fraBenefit.value(),
    claimMonth: `${p.claim.month.year()}-${month}`,
  };
}

export function buildRcpMessage(
  handoff: RcpHandoff,
  household: RcpHousehold
): RcpEstimatesMessage {
  const primary = estimatePerson(household.primary);
  const people: RcpEstimatesMessage['people'] =
    household.spouse === null
      ? [primary]
      : [primary, estimatePerson(household.spouse)];
  return {
    type: 'ssa-tools-benefit-estimates',
    version: 1,
    requestId: handoff.requestId,
    expiresAt: handoff.expiresAt,
    benefitBasis: 'current-dollars',
    benefitDollarYear: household.year,
    people,
  };
}

/** True if `data` is Chartplotter's acknowledgment of this request. */
export function isRcpAck(data: unknown, handoff: RcpHandoff): boolean {
  if (typeof data !== 'object' || data === null) return false;
  const ack = data as Record<string, unknown>;
  return (
    ack.type === ACK_TYPE &&
    ack.version === 1 &&
    ack.requestId === handoff.requestId
  );
}

type MessageListener = (event: MessageEvent) => void;

export interface SendRcpEstimatesOptions {
  /** window.opener: the Chartplotter tab. */
  readonly target: Pick<Window, 'postMessage'>;
  readonly handoff: RcpHandoff;
  readonly message: RcpEstimatesMessage;
  /** Where acknowledgments arrive: this window. */
  readonly events: {
    addEventListener(type: 'message', listener: MessageListener): void;
    removeEventListener(type: 'message', listener: MessageListener): void;
  };
  readonly timeoutMs?: number;
}

/**
 * Posts the estimates and waits for the acknowledgment. Resolves true once
 * Chartplotter confirms, false if posting fails or nothing valid arrives in
 * time. False does not say why: the tab may have closed, reloaded or moved
 * on.
 */
export function sendRcpEstimates(
  options: SendRcpEstimatesOptions
): Promise<boolean> {
  const { target, handoff, message, events } = options;
  const timeoutMs = options.timeoutMs ?? RCP_ACK_TIMEOUT_MS;

  return new Promise((resolve) => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    function finish(confirmed: boolean): void {
      clearTimeout(timer);
      events.removeEventListener('message', onMessage);
      resolve(confirmed);
    }

    function onMessage(event: MessageEvent) {
      if (event.origin !== handoff.returnOrigin) return;
      if (event.source !== target) return;
      if (!isRcpAck(event.data, handoff)) return;
      finish(true);
    }

    events.addEventListener('message', onMessage);
    try {
      target.postMessage(message, handoff.returnOrigin);
    } catch (e) {
      // A closed or navigated tab drops the message without throwing, so a
      // throw here is our own bug (e.g. DataCloneError). Log only its name:
      // the message holds birth dates and benefits.
      console.error(
        'Retirement Chartplotter postMessage failed:',
        e instanceof Error ? e.name : typeof e
      );
      finish(false);
      return;
    }
    timer = setTimeout(() => finish(false), timeoutMs);
  });
}
