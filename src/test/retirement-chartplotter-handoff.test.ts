import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Birthdate } from '#lib/birthday.ts';
import { IntegrationContext } from '#lib/components/integrations/integration-context.ts';
import { buildRcpHousehold } from '#lib/integrations/retirement-chartplotter.ts';
import {
  buildRcpMessage,
  isRcpAck,
  loadRcpHandoff,
  parseRcpHandoff,
  type RcpHandoff,
  saveRcpHandoff,
  sendRcpEstimates,
} from '#lib/integrations/retirement-chartplotter-handoff.ts';
import { Money } from '#lib/money.ts';
import { MonthDate } from '#lib/month-time.ts';
import { Recipient } from '#lib/recipient.ts';

const WWW = 'https://www.retirementchartplotter.com';
const PLUS = 'https://plus.retirementchartplotter.com';

const HANDOFF: RcpHandoff = {
  returnOrigin: WWW,
  requestId: 'req-123',
  expiresAt: '2026-12-04T22:00:00Z',
};

function hashFor(params: Record<string, string>): string {
  return `#${new URLSearchParams({
    integration: 'retirementchartplotter.com',
    ...params,
  })}`;
}

function person(name: string, pia: number, birthdate: Birthdate): Recipient {
  const r = new Recipient();
  r.name = name;
  r.setPia(Money.from(pia));
  r.birthdate = birthdate;
  return r;
}

function month(years: number, months: number): MonthDate {
  return MonthDate.initFromYearsMonths({ years, months });
}

describe('parseRcpHandoff', () => {
  it('reads the return origin, request ID and expiry', () => {
    expect(
      parseRcpHandoff(
        hashFor({
          returnOrigin: WWW,
          requestId: 'req-123',
          expiresAt: '2026-12-04T22:00:00Z',
        })
      )
    ).toEqual(HANDOFF);
  });

  it('accepts the Plus origin', () => {
    expect(
      parseRcpHandoff(
        hashFor({ returnOrigin: PLUS, requestId: 'a', expiresAt: '1' })
      )?.returnOrigin
    ).toBe(PLUS);
  });

  it.each([
    ['a lookalike host', 'https://www.retirementchartplotter.com.evil.example'],
    ['plain http', 'http://www.retirementchartplotter.com'],
    ['a trailing slash', `${WWW}/`],
    ['the bare domain', 'https://retirementchartplotter.com'],
    ['a wildcard', '*'],
  ])('rejects %s as the return origin', (_label, origin) => {
    expect(
      parseRcpHandoff(
        hashFor({ returnOrigin: origin, requestId: 'a', expiresAt: '1' })
      )
    ).toBeNull();
  });

  it('needs all three values', () => {
    expect(parseRcpHandoff(hashFor({ returnOrigin: WWW }))).toBeNull();
    expect(
      parseRcpHandoff(hashFor({ returnOrigin: WWW, requestId: 'a' }))
    ).toBeNull();
    expect(parseRcpHandoff('')).toBeNull();
  });

  it('rejects request IDs and expiries outside a plain token', () => {
    const long = 'x'.repeat(129);
    for (const bad of ['', long, 'a b', '<script>', 'a"b']) {
      expect(
        parseRcpHandoff(
          hashFor({ returnOrigin: WWW, requestId: bad, expiresAt: '1' })
        )
      ).toBeNull();
      expect(
        parseRcpHandoff(
          hashFor({ returnOrigin: WWW, requestId: 'a', expiresAt: bad })
        )
      ).toBeNull();
    }
  });
});

describe('saveRcpHandoff / loadRcpHandoff', () => {
  it('round-trips through storage', () => {
    const storage = new Map<string, string>();
    const fake = {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => storage.set(k, v),
    };
    expect(loadRcpHandoff(fake)).toBeNull();
    saveRcpHandoff(HANDOFF, fake);
    expect(loadRcpHandoff(fake)).toEqual(HANDOFF);
  });

  it('ignores stored values that no longer validate', () => {
    const fake = {
      getItem: () =>
        JSON.stringify({ ...HANDOFF, returnOrigin: 'https://evil.example' }),
      setItem: () => {},
    };
    expect(loadRcpHandoff(fake)).toBeNull();
    const garbage = { getItem: () => '{not json', setItem: () => {} };
    expect(loadRcpHandoff(garbage)).toBeNull();
  });
});

describe('buildRcpMessage', () => {
  const now = month(2026, 11);

  it('lists the primary person first with birth date, PIA and claim month', () => {
    const alex = person('Alex', 2000.9, Birthdate.FromYMD(1965, 2, 15));
    const chris = person('Chris', 900, Birthdate.FromYMD(1966, 6, 20));
    // Chris is the recipient, Alex the higher earner.
    const household = buildRcpHousehold({
      context: new IntegrationContext(chris, alex),
      recipientFilingDate: month(2033, 6),
      spouseFilingDate: month(2032, 2),
      now,
    });
    if (household === null) throw new Error('expected a household');

    expect(buildRcpMessage(HANDOFF, household)).toEqual({
      type: 'ssa-tools-benefit-estimates',
      version: 1,
      requestId: 'req-123',
      expiresAt: '2026-12-04T22:00:00Z',
      benefitBasis: 'current-dollars',
      benefitDollarYear: 2026,
      people: [
        { dateOfBirth: '1965-03-15', pia: 2000, claimMonth: '2032-03' },
        { dateOfBirth: '1966-07-20', pia: 900, claimMonth: '2033-07' },
      ],
    });
  });

  it('sends one person for a single household', () => {
    const alex = person('Alex', 2000, Birthdate.FromYMD(1965, 2, 15));
    const household = buildRcpHousehold({
      context: new IntegrationContext(alex, null),
      recipientFilingDate: month(2032, 2),
      spouseFilingDate: null,
      now,
    });
    if (household === null) throw new Error('expected a household');
    expect(buildRcpMessage(HANDOFF, household).people).toHaveLength(1);
  });

  it('sends the claim month Chartplotter accepts when it was moved', () => {
    const alex = person('Alex', 2000, Birthdate.FromYMD(1965, 2, 15));
    const household = buildRcpHousehold({
      context: new IntegrationContext(alex, null),
      recipientFilingDate: month(2040, 0), // past age 70
      spouseFilingDate: null,
      now,
    });
    if (household === null) throw new Error('expected a household');
    expect(buildRcpMessage(HANDOFF, household).people[0].claimMonth).toBe(
      '2035-03'
    );
  });
});

describe('isRcpAck', () => {
  const ack = {
    type: 'ssa-tools-benefit-estimates-received',
    version: 1,
    requestId: 'req-123',
  };

  it('accepts the acknowledgment for this request', () => {
    expect(isRcpAck(ack, HANDOFF)).toBe(true);
  });

  it.each([
    ['another request', { ...ack, requestId: 'other' }],
    ['another version', { ...ack, version: 2 }],
    ['another type', { ...ack, type: 'ssa-tools-benefit-estimates' }],
    ['a string', 'ssa-tools-benefit-estimates-received'],
    ['null', null],
  ])('rejects %s', (_label, data) => {
    expect(isRcpAck(data, HANDOFF)).toBe(false);
  });
});

describe('sendRcpEstimates', () => {
  type Listener = (e: MessageEvent) => void;
  let listeners: Listener[];
  const events = {
    addEventListener: (_t: 'message', l: Listener) => {
      listeners.push(l);
    },
    removeEventListener: (_t: 'message', l: Listener) => {
      listeners = listeners.filter((x) => x !== l);
    },
  };
  const target = { postMessage: vi.fn() };
  const message = { type: 'ssa-tools-benefit-estimates' } as never;
  const ack = {
    type: 'ssa-tools-benefit-estimates-received',
    version: 1,
    requestId: 'req-123',
  };

  function deliver(init: { origin: string; source: unknown; data: unknown }) {
    for (const l of [...listeners]) l(init as unknown as MessageEvent);
  }

  beforeEach(() => {
    listeners = [];
    target.postMessage.mockReset();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function send() {
    return sendRcpEstimates({
      target,
      handoff: HANDOFF,
      message,
      events,
      timeoutMs: 5000,
    });
  }

  it('posts to the exact return origin and resolves on the acknowledgment', async () => {
    const result = send();
    expect(target.postMessage).toHaveBeenCalledWith(message, WWW);
    deliver({ origin: WWW, source: target, data: ack });
    await expect(result).resolves.toBe(true);
    expect(listeners).toHaveLength(0);
  });

  it('ignores acknowledgments from another origin or window', async () => {
    const result = send();
    deliver({ origin: PLUS, source: target, data: ack });
    deliver({ origin: WWW, source: {}, data: ack });
    deliver({ origin: WWW, source: target, data: { ...ack, requestId: 'x' } });
    vi.advanceTimersByTime(5000);
    await expect(result).resolves.toBe(false);
    expect(listeners).toHaveLength(0);
  });

  it('resolves false when posting throws', async () => {
    target.postMessage.mockImplementation(() => {
      throw new Error('closed');
    });
    await expect(send()).resolves.toBe(false);
    expect(listeners).toHaveLength(0);
  });
});
