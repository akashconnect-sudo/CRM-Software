import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useCrmRange } from '../../context/CrmRangeContext';
import EmptyMotionAvatar from './EmptyMotionAvatar';

const DAY_MS = 86400000;
const COLD_DAYS = 3;

/**
 * At-risk desk — NEW manager rail.
 * Empty → same motion avatar as other dash cards; data arrives → risk grid.
 */
export default function FloorRiskCard({
  sampleLeads = [],
  unassignedCount = 0,
  dueFollowUps = 0,
  missedFollowUps = 0,
  isAdmin = false,
}) {
  const { withRange } = useCrmRange();
  const cold = useMemo(() => {
    const now = Date.now();
    const closed = new Set(['CONVERTED', 'NOT_INTERESTED', 'LOST']);
    return (sampleLeads || []).filter((l) => {
      if (!l || closed.has(l.status)) return false;
      const t = new Date(l.updatedAt || l.createdAt || 0).getTime();
      if (!t) return false;
      return now - t >= COLD_DAYS * DAY_MS;
    }).length;
  }, [sampleLeads]);

  const overdue = Number(missedFollowUps) || 0;
  const due = Number(dueFollowUps) || 0;
  const wait = Number(unassignedCount) || 0;
  const riskScore = wait * 3 + overdue * 2 + cold + (due > 0 ? 1 : 0);
  const hasRisk = wait > 0 || overdue > 0 || cold > 0 || due > 0;

  let headline = 'Floor is calm';
  let copy = 'No aging waiters, no overdue promises, no cold open files.';
  if (wait > 0) {
    headline = `${wait} unowned still aging`;
    copy = 'Unassigned customers cool fastest — claim or hand off before the trail goes cold.';
  } else if (overdue > 0) {
    headline = `${overdue} overdue promise${overdue === 1 ? '' : 's'}`;
    copy = 'Callback dates already slipped. Clear missed follow-ups before new dials.';
  } else if (cold > 0) {
    headline = `${cold} cold open file${cold === 1 ? '' : 's'}`;
    copy = `No touch in ${COLD_DAYS}+ days on open pipeline — re-open or rechurn.`;
  } else if (due > 0) {
    headline = `${due} due today`;
    copy = "Promises still on today's list — knock them out before the evening wrap.";
  }

  const rows = [
    {
      id: 'wait',
      label: 'Unowned',
      value: wait,
      hint: 'waiting for owner',
      to: isAdmin ? '/allocations' : '/leads?status=NEW',
      hot: wait > 0,
    },
    {
      id: 'overdue',
      label: 'Overdue FU',
      value: overdue,
      hint: 'missed callbacks',
      to: '/follow-ups?type=missed',
      hot: overdue > 0,
    },
    {
      id: 'due',
      label: 'Due today',
      value: due,
      hint: 'still open',
      to: '/follow-ups?type=today',
      hot: due > 0 && overdue === 0,
    },
    {
      id: 'cold',
      label: 'Cold open',
      value: cold,
      hint: `${COLD_DAYS}d+ quiet`,
      to: '/leads',
      hot: cold > 0 && wait === 0 && overdue === 0,
    },
  ];

  return (
    <div className="dash-v2__card floor-risk" aria-label="At-risk desk">
      <div className="dash-v2__card-head">
        <h2>At-risk desk</h2>
        {hasRisk ? (
          <span className="floor-risk__score is-hot">Risk {riskScore}</span>
        ) : null}
      </div>
      <p className="floor-risk__intro">
        Live risk rail for managers — aging waiters, slipped promises, and quiet open files.
      </p>

      {!hasRisk ? (
        <EmptyMotionAvatar
          label="No risk on the floor"
          hint="Unowned, overdue, due, and cold files show up here"
        />
      ) : (
        <>
          <p className="floor-risk__headline">{headline}</p>
          <p className="floor-risk__copy">{copy}</p>
          <div className="floor-risk__grid">
            {rows.map((row) => (
              <Link
                key={row.id}
                to={withRange(row.to)}
                className={`floor-risk__cell${row.hot ? ' is-hot' : ''} no-underline`}
              >
                <span className="floor-risk__cell-label">{row.label}</span>
                <span className="floor-risk__cell-value">{row.value}</span>
                <span className="floor-risk__cell-hint">{row.hint}</span>
              </Link>
            ))}
          </div>
          <div className="floor-risk__foot">
            <Link to={withRange('/follow-ups')} className="dash-link no-underline text-xs">
              Follow-up radar →
            </Link>
            {isAdmin ? (
              <Link to={withRange('/allocations')} className="dash-link no-underline text-xs">
                Assign waiting →
              </Link>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}
