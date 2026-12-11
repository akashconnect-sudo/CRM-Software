import { describe, it, expect } from 'vitest';
import { nextRoundRobinIndex, pickFewestOpenMember } from '../../src/utils/assignmentMath.js';

describe('assignment math', () => {
  const pool = ['a', 'b', 'c'];

  it('round-robin starts at 0 when no last assignee', () => {
    expect(nextRoundRobinIndex(pool, null)).toBe(0);
  });

  it('round-robin advances and wraps', () => {
    expect(nextRoundRobinIndex(pool, 'a')).toBe(1);
    expect(nextRoundRobinIndex(pool, 'b')).toBe(2);
    expect(nextRoundRobinIndex(pool, 'c')).toBe(0);
  });

  it('round-robin resets when last id left the pool', () => {
    expect(nextRoundRobinIndex(pool, 'gone')).toBe(0);
  });

  it('fewest-open picks the least busy member and stays stable on ties', () => {
    const counts = new Map([
      ['a', 5],
      ['b', 2],
      ['c', 2],
    ]);
    // first with min among equals keeps earlier member when scanning finds equal?
    // b is first to reach min 2 after a (5)
    expect(pickFewestOpenMember(['a', 'b', 'c'], counts)).toBe('b');
  });

  it('fewest-open updates correctly when counts are plain objects', () => {
    expect(pickFewestOpenMember(['x', 'y'], { x: 3, y: 1 })).toBe('y');
  });
});
