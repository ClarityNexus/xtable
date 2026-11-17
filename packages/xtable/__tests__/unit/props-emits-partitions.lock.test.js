import { describe, expect, it } from 'vitest';
import {
  clarityTableProps,
  clarityTablePropPartitions,
} from '../../src/interface';
import {
  TABLE_EMIT_NAMES,
  clarityTableEmitPartitions,
} from '../../src/emits';

describe('clarityTableProps 分区锁', () => {
  it('分区键互斥，并与 clarityTableProps（含 plugins）并集相等', () => {
    const seen = new Set();
    const fromPartitions = [];

    for (const [name, bag] of Object.entries(clarityTablePropPartitions)) {
      const keys = Object.keys(bag);

      expect(keys.length, name).toBeGreaterThan(0);

      for (const key of keys) {
        expect(seen.has(key), `props 分区重叠: ${key} @ ${name}`).toBe(false);
        seen.add(key);
        fromPartitions.push(key);
      }
    }

    const all = Object.keys(clarityTableProps);

    expect(all).toContain('plugins');
    expect([...fromPartitions, 'plugins'].sort()).toEqual([...all].sort());
  });

  it('分区对象已冻结且条目数为 15', () => {
    expect(Object.isFrozen(clarityTablePropPartitions)).toBe(true);
    expect(Object.keys(clarityTablePropPartitions)).toHaveLength(15);
  });
});

describe('clarityTableEmits 分区锁', () => {
  it('分区事件互斥，并与 TABLE_EMIT_NAMES（含 plugin-error）并集相等', () => {
    const seen = new Set();
    const fromPartitions = [];

    for (const [name, events] of Object.entries(clarityTableEmitPartitions)) {
      expect(events.length, name).toBeGreaterThan(0);

      for (const event of events) {
        expect(seen.has(event), `emits 分区重叠: ${event} @ ${name}`).toBe(
          false,
        );
        seen.add(event);
        fromPartitions.push(event);
      }
    }

    expect([...fromPartitions, 'plugin-error'].sort()).toEqual(
      [...TABLE_EMIT_NAMES].sort(),
    );
  });

  it('分区对象已冻结', () => {
    expect(Object.isFrozen(clarityTableEmitPartitions)).toBe(true);
  });
});
