import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { aiApi, pollAiJob } from '../../api';
import { getApiErrorMessage } from '../../utils/apiError';
import { useToast } from '../../context/ToastContext';

const MODELS = [
  {
    id: 'advisor',
    name: 'Desk Advisor',
    blurb: 'Ask about pipeline, owners, and follow-ups for this company only.',
    badge: 'Chat',
  },
  {
    id: 'followup',
    name: 'Follow-up Drafts',
    blurb: 'Suggests next-step copy from a customer record — never other tenants.',
    badge: 'Draft',
    to: '/leads',
  },
  {
    id: 'pulse',
    name: 'Lead Pulse',
    blurb: 'Scores urgency from this workspace’s calls and stages.',
    badge: 'Pulse',
    to: '/leads',
  },
];

const PROMPTS = [
  { id: 'hot', label: 'Who needs a call now?', q: 'Which customers need a call today and why?' },
  {
    id: 'own',
    label: 'Unowned leads',
    q: 'How many leads have no owner and what should we do first?',
  },
  {
    id: 'conv',
    label: 'Conversion tip',
    q: 'What is blocking conversion in this company pipeline?',
  },
];

/**
 * Company-scoped AI models + prompts. Use variant="bay" when parent owns the section heading.
 */
export default function PipelineAiStudio({
  canAI = false,
  localTips = [],
  companyName = 'Your workspace',
  variant = 'default',
}) {
  const toast = useToast();
  const navigate = useNavigate();
  const [status, setStatus] = useState({
    loading: true,
    enabled: false,
    inferenceConfigured: false,
  });
  const [busyId, setBusyId] = useState(null);
  const [reply, setReply] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!canAI) {
        if (!cancelled) {
          setStatus({ loading: false, enabled: false, inferenceConfigured: false });
        }
        return;
      }
      try {
        const res = await aiApi.status();
        const data = res.data?.data || {};
        if (!cancelled) {
          setStatus({
            loading: false,
            enabled: Boolean(data.enabled),
            inferenceConfigured: Boolean(data.inferenceConfigured),
          });
        }
      } catch {
        if (!cancelled) {
          setStatus({ loading: false, enabled: false, inferenceConfigured: false });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [canAI]);

  const liveReady = canAI && status.enabled && status.inferenceConfigured;
  const tips = useMemo(() => (Array.isArray(localTips) ? localTips.slice(0, 3) : []), [localTips]);

  const runPrompt = useCallback(
    async (prompt) => {
      setError('');
      setReply('');
      if (!liveReady) {
        const tip = tips[0]?.summary || tips[0]?.title;
        setReply(
          tip
            ? `Workspace tip for ${companyName}: ${tip}`
            : `AI chat unlocks on eligible plans. Meanwhile use Focus missions on the left — data stays inside ${companyName}.`
        );
        return;
      }
      setBusyId(prompt.id);
      try {
        const res = await aiApi.askAdvisor({ question: prompt.q, history: [] });
        const jobId = res.data?.data?.jobId;
        if (!jobId) throw new Error('No job id');
        const job = await pollAiJob(jobId);
        if (job.status === 'FAILED') {
          throw new Error(job.error || 'AI job failed');
        }
        const text = job.result?.reply || 'No reply generated.';
        setReply(text);
      } catch (err) {
        const msg = getApiErrorMessage(err, 'AI is busy — try again shortly');
        setError(msg);
        const tip = tips[0]?.summary || tips[0]?.title;
        if (tip) setReply(`Fallback tip: ${tip}`);
        toast.error(msg);
      } finally {
        setBusyId(null);
      }
    },
    [liveReady, tips, companyName, toast]
  );

  const inBay = variant === 'bay';

  return (
    <div className={`pipe-ai${inBay ? ' pipe-ai--bay' : ''}`}>
      <div className="pipe-ai__head">
        <div>
          <p className="pipe-ai__kicker">{inBay ? 'AI models' : 'AI models · this company only'}</p>
          {!inBay ? <h3 className="pipe-ai__title">Workspace AI</h3> : null}
          {inBay ? (
            <h3 className="pipe-ai__title pipe-ai__title--bay">Ask · draft · pulse</h3>
          ) : null}
        </div>
        <span
          className={`pipe-ai__status ${liveReady ? 'is-live' : status.loading ? 'is-wait' : 'is-local'}`}
        >
          {status.loading ? 'Checking…' : liveReady ? 'Live' : canAI ? 'Local tips' : 'Desk tips'}
        </span>
      </div>

      <ul className="pipe-ai__models">
        {MODELS.map((m) => (
          <li key={m.id}>
            <button
              type="button"
              className="pipe-ai__model"
              onClick={() => {
                if (m.id === 'advisor') {
                  runPrompt(PROMPTS[0]);
                  return;
                }
                if (m.to) navigate(m.to);
              }}
            >
              <span className="pipe-ai__model-badge">{m.badge}</span>
              <strong>{m.name}</strong>
              <span>{m.blurb}</span>
            </button>
          </li>
        ))}
      </ul>

      <p className="pipe-ai__side-label">Try a prompt</p>
      <div className="pipe-ai__prompts">
        {PROMPTS.map((p) => (
          <button
            key={p.id}
            type="button"
            className="pipe-ai__prompt"
            disabled={Boolean(busyId)}
            onClick={() => runPrompt(p)}
          >
            {busyId === p.id ? 'Thinking…' : p.label}
          </button>
        ))}
      </div>

      {error ? <p className="pipe-ai__err">{error}</p> : null}
      {reply ? (
        <div className="pipe-ai__reply" role="status">
          <p>{reply}</p>
        </div>
      ) : tips.length > 0 ? (
        <ul className="pipe-ai__tips">
          {tips.map((t) => (
            <li key={t.id || t.title}>
              <strong>{t.title}</strong>
              <span>{t.summary}</span>
              {t.to ? (
                <Link to={t.to} className="pipe-ai__tip-link">
                  Open →
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="pipe-ai__idle">
          Prompts stay inside <strong>{companyName}</strong> — never shared with other companies.
        </p>
      )}

      {canAI ? (
        <p className="pipe-ai__foot">
          Full chat: use the <strong>AI Advisor</strong> button when Live.
        </p>
      ) : (
        <p className="pipe-ai__foot">
          Upgrade to an AI-eligible plan for live Desk Advisor. Tips above still use this
          company&apos;s numbers only.
        </p>
      )}
    </div>
  );
}
