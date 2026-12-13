import { Link } from 'react-router-dom';
import { useCrmRange } from '../../context/CrmRangeContext';
import EmptyMotionAvatar from './EmptyMotionAvatar';

/**
 * Unique right-rail / pipe-desk panel — reply & email pulse for waiting leads.
 */
export default function ReplyQueueCard({ leads = [], unassignedCount = 0 }) {
  const { withRange } = useCrmRange();
  const queue = (leads || []).slice(0, 4).map((lead) => ({
    id: lead.id,
    name: lead.customerName || 'Customer',
    email: lead.email || null,
    blurb: lead.email
      ? `Draft: Hi ${String(lead.customerName || '').split(/\s+/)[0] || 'there'}, following up on your enquiry…`
      : 'No email on file — call or WhatsApp instead.',
  }));

  return (
    <div className="dash-v2__card reply-queue">
      <div className="dash-v2__card-head">
        <h2>Reply queue</h2>
        <Link to={withRange('/inbox/gmail')} className="dash-link no-underline">
          Inbox
        </Link>
      </div>
      <p className="reply-queue__intro">
        Suggested first lines for people waiting on you
        {unassignedCount > 0 ? ` · ${unassignedCount} unowned` : ''}.
      </p>
      {queue.length === 0 ? (
        <EmptyMotionAvatar label="No replies waiting" hint="Customers with emails show up here" />
      ) : (
        <ul className="reply-queue__list">
          {queue.map((item) => (
            <li key={item.id} className="reply-queue__item">
              <div className="reply-queue__avatar" aria-hidden="true">
                {String(item.name).charAt(0).toUpperCase()}
              </div>
              <div className="reply-queue__meta">
                <p className="reply-queue__name">{item.name}</p>
                <p className="reply-queue__blurb">{item.blurb}</p>
              </div>
              <Link
                to={withRange(`/leads/${item.id}`)}
                className="btn-primary text-xs no-underline shrink-0"
              >
                Open
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="reply-queue__foot">
        <Link to={withRange('/templates/email')} className="btn-secondary text-xs no-underline">
          Email desk
        </Link>
        <Link to={withRange('/templates/whatsapp')} className="dash-link no-underline text-xs">
          WhatsApp →
        </Link>
      </div>
    </div>
  );
}
