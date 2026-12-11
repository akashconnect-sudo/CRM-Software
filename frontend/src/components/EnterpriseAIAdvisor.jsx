import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { buildAdvisorState } from '../utils/enterpriseAdvisorEngine';
import { useToast } from '../context/ToastContext';
import { funnelStageKeys } from '../utils/leadScore';
import { STATUS_LABELS } from '../utils/constants';
import ReplyQueueCard from './dashboard/ReplyQueueCard';
import PipelineAiStudio from './dashboard/PipelineAiStudio';
import EmptyMotionAvatar from './dashboard/EmptyMotionAvatar';
import { userCanAccessAI } from '../utils/planAccess';
import { useAuth } from '../context/AuthContext';

const FUNNEL_COLORS = ['#14b8a6', '#3b82f6', '#f43f5e', '#84cc16', '#6366f1', '#a855f7'];

/**
 * Company-scoped pipeline desk — live counts from /reports/dashboard + follow-up stats.
 * Visual: stage funnel (Zoho-inspired, not a clone) with bottom→top reveal.
 */
export default function EnterpriseAIAdvisor({
  data = {},
  followUps = [],
  followUpStats = null,
  missedFollowUps = [],
  employees = [],
  statusLabels = STATUS_LABELS,
  replyLeads = [],
  unassignedCount = 0,
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const canAI = userCanAccessAI(user);
  const [activeMissionId, setActiveMissionId] = useState(null);

  const state = useMemo(
    () =>
      buildAdvisorState({
        data,
        followUps,
        followUpStats,
        missedFollowUps,
        employees,
      }),
    [data, followUps, followUpStats, missedFollowUps, employees]
  );

  const funnel = useMemo(() => {
    const byStatus = new Map(
      (data?.statusBreakdown || []).map((s) => [s.status, Number(s.count) || 0])
    );
    const rows = funnelStageKeys().map((status, i) => ({
      status,
      name: statusLabels[status] || STATUS_LABELS[status] || status.replace(/_/g, ' '),
      value: byStatus.get(status) || 0,
      color: FUNNEL_COLORS[i % FUNNEL_COLORS.length],
    }));
    const total = rows.reduce((s, r) => s + r.value, 0);
    return { rows, total };
  }, [data?.statusBreakdown, statusLabels]);

  const activeMission =
    state.missions.find((m) => m.id === activeMissionId) || state.missions[0] || null;

  const exportDiagnostic = async () => {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(
          {
            ...state.diagnosticExport,
            companyScoped: true,
            statusBreakdown: data?.statusBreakdown || [],
            totalLeads: data?.totalLeads ?? 0,
          },
          null,
          2
        )
      );
      toast.success('Diagnostic copied');
    } catch {
      toast.error('Could not copy diagnostic');
    }
  };

  const maxFunnel = Math.max(...funnel.rows.map((r) => r.value), 1);

  const localTips = state.missions.map((m) => ({
    id: m.id,
    title: m.title,
    summary: m.summary,
    to: m.steps?.find((s) => s.action === 'navigate' && s.to)?.to || '/leads',
  }));

  return (
    <div className="pipe-lane page-enter" aria-label="Pipeline and sales copilot">
      <section className="pipe-desk" aria-label="Pipeline desk">
        <header className="pipe-desk__head">
          <div>
            <p className="pipe-desk__kicker">Live workspace · company data</p>
            <h2 className="pipe-desk__title">Pipeline by stage</h2>
            <p className="pipe-desk__sub">
              Counts from your company CRM only — health, intake, and stages update with each
              refresh.
            </p>
          </div>
          <button type="button" className="pipe-desk__export" onClick={exportDiagnostic}>
            Export snapshot
          </button>
        </header>

        <div className="pipe-desk__metrics">
          {state.signals.map((sig, i) => (
            <button
              key={sig.id}
              type="button"
              className={`pipe-desk__metric pipe-desk__metric--${sig.tone} pipe-desk__rise`}
              style={{ animationDelay: `${i * 55}ms` }}
              disabled={!sig.action}
              onClick={() => sig.action && navigate(sig.action)}
            >
              <span className="pipe-desk__metric-label">{sig.label}</span>
              <span className="pipe-desk__metric-value">
                {sig.value}
                {sig.unit ? <small>{sig.unit}</small> : null}
              </span>
            </button>
          ))}
        </div>

        <div className="pipe-desk__body">
          <div
            className="pipe-desk__funnel-card pipe-desk__rise"
            style={{ animationDelay: '120ms' }}
          >
            <div className="pipe-desk__funnel-head">
              <h3>My pipeline by stage</h3>
              <span className="pipe-desk__funnel-total">{funnel.total} open in funnel</span>
            </div>

            {funnel.total === 0 ? (
              <div className="pipe-desk__empty">
                <EmptyMotionAvatar
                  label="No stage counts yet"
                  hint="Pipeline fills when customers land in stages"
                />
                <Link
                  to="/add-import"
                  className="btn-primary text-sm no-underline mt-3 inline-flex"
                >
                  Add customers
                </Link>
              </div>
            ) : (
              <ul className="pipe-desk__funnel">
                {funnel.rows.map((row, i) => {
                  const widthPct = Math.max(18, Math.round((row.value / maxFunnel) * 100));
                  const fromBottom = funnel.rows.length - 1 - i;
                  return (
                    <li
                      key={row.status}
                      className="pipe-desk__funnel-row pipe-desk__rise"
                      style={{ animationDelay: `${180 + fromBottom * 70}ms` }}
                    >
                      <button
                        type="button"
                        className="pipe-desk__funnel-bar"
                        style={{
                          width: `${widthPct}%`,
                          background: row.color,
                        }}
                        onClick={() => navigate(`/leads?status=${row.status}`)}
                        title={`Open ${row.name}`}
                      >
                        <span className="pipe-desk__funnel-count">{row.value}</span>
                      </button>
                      <div className="pipe-desk__funnel-meta">
                        <span className="pipe-desk__funnel-dot" style={{ background: row.color }} />
                        <span className="pipe-desk__funnel-name">{row.name}</span>
                        <strong>{row.value}</strong>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <aside className="pipe-desk__side pipe-desk__rise" style={{ animationDelay: '200ms' }}>
            <div className="pipe-desk__health">
              <div className="pipe-desk__health-score" data-tone={state.healthLabel.toLowerCase()}>
                <strong>{state.healthScore}</strong>
                <span>{state.healthLabel}</span>
              </div>
              <p>
                Health from this company&apos;s follow-ups, conversion (
                {state.conversionRate.toFixed(1)}%), and call outcomes — not a shared demo score.
              </p>
            </div>

            {state.missions.length > 0 ? (
              <div className="pipe-desk__missions">
                <p className="pipe-desk__side-label">Focus</p>
                <div className="pipe-desk__tabs">
                  {state.missions.slice(0, 3).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className={`pipe-desk__tab${activeMission?.id === m.id ? ' is-on' : ''}`}
                      onClick={() => setActiveMissionId(m.id)}
                    >
                      {m.title}
                    </button>
                  ))}
                </div>
                {activeMission ? (
                  <div className="pipe-desk__mission">
                    <p className="pipe-desk__mission-sum">{activeMission.summary}</p>
                    <ul>
                      {activeMission.steps.slice(0, 3).map((step) => (
                        <li key={step.id}>
                          <span>{step.label}</span>
                          <button
                            type="button"
                            className="pipe-desk__go"
                            onClick={() => {
                              if (step.action === 'navigate' && step.to) navigate(step.to);
                              else if (step.action === 'copy' && step.text) {
                                navigator.clipboard.writeText(step.text).then(
                                  () => toast.success('Copied'),
                                  () => toast.error('Copy failed')
                                );
                              } else if (step.text) toast.success(step.text);
                            }}
                          >
                            {step.action === 'copy' ? 'Copy' : 'Go'}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="pipe-desk__quick">
              <p className="pipe-desk__side-label">Quick moves</p>
              <Link to="/leads" className="pipe-desk__quick-link">
                Customers
              </Link>
              <Link to="/follow-ups" className="pipe-desk__quick-link">
                Follow-ups
              </Link>
              <Link to="/calls" className="pipe-desk__quick-link">
                Call logs
              </Link>
              <Link to="/add-import" className="pipe-desk__quick-link">
                Import data
              </Link>
            </div>
          </aside>
        </div>
      </section>

      <aside className="ai-bay" aria-label="Sales Copilot">
        <header className="ai-bay__head">
          <div className="ai-bay__mark" aria-hidden="true" />
          <div className="ai-bay__titles">
            <p className="ai-bay__kicker">Outside pipeline · this company only</p>
            <h2 className="ai-bay__title">Sales Copilot</h2>
            <p className="ai-bay__sub">
              Models, prompts, and reply queue sit beside the pipeline — not inside it — so the
              stage board stays clean.
            </p>
          </div>
        </header>
        <div className="ai-bay__body">
          <PipelineAiStudio
            variant="bay"
            canAI={canAI}
            companyName={user?.companyName || 'Your workspace'}
            localTips={localTips}
          />
          <ReplyQueueCard leads={replyLeads} unassignedCount={unassignedCount} />
        </div>
      </aside>
    </div>
  );
}
