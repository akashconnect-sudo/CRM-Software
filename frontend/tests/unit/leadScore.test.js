import { describe, it, expect } from 'vitest';
import { computeLeadScore, pickBestNextCall, funnelStageKeys } from '../../src/utils/leadScore';

describe('computeLeadScore', () => {
  const cases = [
    ['NEW', 30],
    ['ASSIGNED', 35],
    ['CONTACTED', 40],
    ['INTERESTED', 65],
    ['FOLLOW_UP', 75],
    ['CONVERTED', 99], // base 100 capped at 99
    ['NOT_INTERESTED', 5],
    ['LOST', 0],
  ];

  it.each(cases)('stage %s base → score %i (capped)', (status, expected) => {
    const { score } = computeLeadScore({ status });
    expect(score).toBe(expected);
  });

  it('adds deal value and source bonus then caps at 99', () => {
    const { score, tier } = computeLeadScore({
      status: 'FOLLOW_UP',
      dealValue: 500000,
      source: 'REFERRAL',
    });
    // 75 + 15 + 10 = 100 → 99
    expect(score).toBe(99);
    expect(tier).toBe('hot');
  });

  it('scales smaller deal values and website source', () => {
    expect(computeLeadScore({ status: 'NEW', value: 6000, source: 'WEBSITE' }).score).toBe(40); // 30+5+5
    expect(computeLeadScore({ status: 'NEW', budget: 1000 }).score).toBe(33); // 30+3
    expect(computeLeadScore({ status: 'NEW', dealValue: 30000 }).score).toBe(38); // 30+8
    expect(computeLeadScore({ status: 'NEW', dealValue: 150000 }).score).toBe(42); // 30+12
  });

  it('classifies Hot ≥75, Warm ≥50, Cold otherwise', () => {
    expect(computeLeadScore({ status: 'FOLLOW_UP' }).tier).toBe('hot');
    expect(computeLeadScore({ status: 'INTERESTED' }).tier).toBe('warm');
    expect(computeLeadScore({ status: 'NEW' }).tier).toBe('cold');
    expect(computeLeadScore({ status: 'LOST' }).label).toBe('Cold');
  });

  it('handles null lead', () => {
    expect(computeLeadScore(null)).toEqual({ score: 0, tier: 'cold', label: 'Cold' });
  });

  it('pickBestNextCall skips Converted / Not interested / Lost', () => {
    const best = pickBestNextCall([
      { id: '1', status: 'CONVERTED' },
      { id: '2', status: 'NOT_INTERESTED' },
      { id: '3', status: 'LOST' },
      { id: '4', status: 'INTERESTED' },
      { id: '5', status: 'NEW' },
    ]);
    expect(best.id).toBe('4');
  });

  it('exposes funnel stage keys', () => {
    expect(funnelStageKeys()).toContain('NEW');
    expect(funnelStageKeys()).toContain('CONVERTED');
  });
});
