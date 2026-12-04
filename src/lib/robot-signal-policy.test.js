import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

function setup() {
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const context = {};
  runInNewContext(readFileSync('public/robot-signal-policy.js', 'utf8'), context);
  return { storage, values, create: scope => context.TradeNestSignalPolicy.create(storage, scope) };
}
describe('new robot trade signals only', () => {
  it('skips the entire old unread backlog, including 67,000 signals', () => {
    const { create, values } = setup();
    const policy = create('robot-A');
    policy.baseline(Array.from({ length: 67000 }, (_, i) => ({ id: i + 1 })));
    expect(policy.claim({ id: 1 })).toBe(false);
    expect(policy.claim({ id: 67000 })).toBe(false);
    expect(policy.claim({ id: 67001 })).toBe(true);
    expect(Array.from(values.values())[0].length).toBeLessThan(100);
  });
  it('shows a new signal only once despite duplicate polls and reopening', () => {
    const { create } = setup();
    const policy = create('robot-A');
    policy.baseline([{ id: 7 }]);
    expect(policy.claim({ id: 8 })).toBe(true);
    expect(policy.claim({ id: 8 })).toBe(false);
    expect(create('robot-A').claim({ id: 8 })).toBe(false);
  });
  it('skips signals received while stopped at the next Start snapshot', () => {
    const { create } = setup();
    create('robot-A').baseline([{ id: 1 }]);
    const restarted = create('robot-A');
    restarted.baseline([{ id: 1 }, { id: 2 }]);
    expect(restarted.claim({ id: 2 })).toBe(false);
    expect(restarted.claim({ id: 3 })).toBe(true);
  });
  it('preserves out-of-order new IDs, string IDs and robot isolation', () => {
    const { create } = setup();
    const policy = create('robot-A');
    policy.baseline([{ id: 1 }, { id: 3 }]);
    expect(policy.claim({ id: 2 })).toBe(true);
    expect(policy.claim({ signal_id: 'new-signal' })).toBe(true);
    expect(create('robot-A').claim({ signal_id: 'new-signal' })).toBe(false);
    expect(create('robot-B').claim({ id: 2 })).toBe(true);
  });
  it('fails closed before any trade when receipt storage cannot be saved', () => {
    const { create, storage } = setup();
    const policy = create('robot-A');
    policy.baseline([]);
    storage.setItem = () => { throw new Error('Quota exceeded'); };
    expect(() => policy.claim({ id: 1 })).toThrow('Quota exceeded');
  });
});