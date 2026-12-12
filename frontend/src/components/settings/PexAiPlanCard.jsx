import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { userCanAccessAI } from '../../utils/planAccess';
import { AI_ADDON_MONTHLY_INR, AI_ASSISTANT_NAME, formatInr } from '../../constants/modularPricing';

const SCOPE_LINES = [
  'Calls & call logs',
  'Meetings & calendar',
  'Follow-ups',
  'Leads, notes & pipeline',
  'Team, reports & more',
];

export default function PexAiPlanCard() {
  const { user, isSuperAdmin } = useAuth();
  const entitled = userCanAccessAI(user) || Boolean(user?.aiEntitled);
  const priceLabel =
    AI_ADDON_MONTHLY_INR != null ? `${formatInr(AI_ADDON_MONTHLY_INR)}/mo` : 'Price coming soon';

  return (
    <div id="plan-pex-ai" className="profile-card">
      <div className="profile-card-head">
        <div>
          <h2 className="profile-card-title">{AI_ASSISTANT_NAME}</h2>
          <p className="profile-card-sub">
            Ask about calls, meetings, follow-ups, and everything in this CRM — Hindi, English, or
            Hinglish.
          </p>
        </div>
        <span className={`profile-verified-badge ${entitled ? '' : 'profile-verified-badge--warn'}`}>
          {entitled ? 'Unlocked' : 'Locked'}
        </span>
      </div>

      <ul className="text-sm text-muted mb-4 space-y-1" style={{ listStyle: 'disc', paddingLeft: '1.1rem' }}>
        {SCOPE_LINES.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>

      <div className="profile-readonly-grid mb-4">
        <div className="profile-field-block">
          <span className="profile-label">Add-on</span>
          <span className="profile-value">{priceLabel}</span>
        </div>
        <div className="profile-field-block">
          <span className="profile-label">Access</span>
          <span className="profile-value">
            {entitled ? 'All roles on this workspace' : 'Super Admin unlocks for the team'}
          </span>
        </div>
      </div>

      {!entitled ? (
        <div className="alert-info text-sm">
          {isSuperAdmin
            ? `${AI_ASSISTANT_NAME} unlocks when the AI module is on this plan. Pricing: ${priceLabel}. Checkout for the add-on ships with the next billing step.`
            : `Ask your Super Admin to unlock ${AI_ASSISTANT_NAME} under Settings → Plan.`}
        </div>
      ) : (
        <p className="text-sm text-muted">
          Open the Dashboard to chat with {AI_ASSISTANT_NAME}.{' '}
          <Link to="/dashboard" className="text-primary-500 underline-offset-2 hover:underline">
            Go to Dashboard
          </Link>
        </p>
      )}
    </div>
  );
}
