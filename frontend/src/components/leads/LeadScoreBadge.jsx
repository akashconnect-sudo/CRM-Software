import { computeLeadScore } from '../../utils/leadScore';

/**
 * Compact Hot / Warm / Cold pill from Phase 3 derived score.
 * Pulse (AI) stays separate — this is the buy-likelihood pill.
 */
export default function LeadScoreBadge({ lead, showScore = true, className = '' }) {
  const { score, tier, label } = computeLeadScore(lead);
  return (
    <span
      className={`lead-score-badge lead-score-badge--${tier} ${className}`.trim()}
      title={`Score ${score} — ${label}. Higher means more likely to buy.`}
    >
      {showScore ? <span className="lead-score-badge__n">{score}</span> : null}
      <span className="lead-score-badge__label">{label}</span>
    </span>
  );
}
