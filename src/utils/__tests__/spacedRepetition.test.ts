import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { addDaysIsoDate, getTodayIsoDate } from '../spacedRepetition';

describe('learnsphere spacedRepetition utilities', () => {
  it('returns valid ISO date strings and adds days accurately', () => {
    const today = getTodayIsoDate();
    assert.match(today, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(addDaysIsoDate('2026-01-10', 5), '2026-01-15');
    assert.equal(addDaysIsoDate('2026-01-30', 3), '2026-02-02');
  });
});
