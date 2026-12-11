import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const FAQ = [
  {
    q: 'How do I add my customers?',
    a: (
      <>
        Open{' '}
        <Link to="/add-import" className="text-primary-600 hover:underline">
          Add / Import Data
        </Link>{' '}
        to upload a file or add one customer. You can also use Add Lead on the Customers page.
      </>
    ),
  },
  {
    q: 'How do I share leads between my team?',
    a: (
      <>
        Go to{' '}
        <Link to="/allocations" className="text-primary-600 hover:underline">
          Allocations
        </Link>{' '}
        to assign customers who are waiting for an owner. Lead assignment rules live in Settings.
      </>
    ),
  },
  {
    q: 'How do I never miss a follow-up?',
    a: (
      <>
        Check{' '}
        <Link to="/follow-ups" className="text-primary-600 hover:underline">
          Follow-Ups
        </Link>{' '}
        and the Calendar every day. Turn on follow-up alerts in Settings if your plan includes them.
      </>
    ),
  },
  {
    q: 'How do I win back lost customers?',
    a: (
      <>
        Open{' '}
        <Link to="/rechurn" className="text-primary-600 hover:underline">
          Rechurn Customers
        </Link>{' '}
        for people marked Lost or Not interested, then start a fresh follow-up.
      </>
    ),
  },
  {
    q: 'How do I restore something I deleted by mistake?',
    a: (
      <>
        Open{' '}
        <Link to="/bin" className="text-primary-600 hover:underline">
          Bin
        </Link>
        , find the item, and tap Restore. Items stay there for 30 days.
      </>
    ),
  },
];

export default function HelpSupport() {
  const { user } = useAuth();
  const toast = useToast();
  const [openIdx, setOpenIdx] = useState(0);
  const [report, setReport] = useState('');
  const [sending, setSending] = useState(false);

  const submitReport = async (e) => {
    e.preventDefault();
    const text = report.trim();
    if (!text) {
      toast.error('Write a short note about the problem');
      return;
    }
    setSending(true);
    try {
      const subject = encodeURIComponent(
        `PEXBIT CRM problem — ${user?.companyName || 'workspace'}`
      );
      const body = encodeURIComponent(
        [
          text,
          '',
          `—`,
          `Name: ${user?.name || ''}`,
          `Email: ${user?.email || ''}`,
          `Company: ${user?.companyName || ''} (${user?.companyId || user?.company?.id || ''})`,
        ].join('\n')
      );
      window.location.href = `mailto:infopexbit@gmail.com?subject=${subject}&body=${body}`;
      toast.success('Thanks. We will reply by email.');
      setReport('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="page-enter max-w-3xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-main tracking-tight">Help & Support</h1>
        <p className="text-sm text-muted mt-1">Short answers, then a way to reach Pexbit.</p>
      </div>

      <section className="card p-0 overflow-hidden mb-4">
        <h2 className="text-sm font-semibold text-main px-4 py-3 border-b border-default">
          How do I…
        </h2>
        <ul>
          {FAQ.map((item, idx) => {
            const open = openIdx === idx;
            return (
              <li key={item.q} className="border-b border-default last:border-0">
                <button
                  type="button"
                  className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left"
                  onClick={() => setOpenIdx(open ? -1 : idx)}
                  aria-expanded={open}
                >
                  <span className="font-medium text-main text-sm">{item.q}</span>
                  <span className="text-muted text-xs" aria-hidden>
                    {open ? '−' : '+'}
                  </span>
                </button>
                {open ? (
                  <div className="px-4 pb-4 text-sm text-muted leading-relaxed">{item.a}</div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card p-5 mb-4">
        <h2 className="font-semibold text-main">Contact Pexbit</h2>
        <p className="text-sm text-muted mt-2">
          Email{' '}
          <a className="text-primary-600 hover:underline" href="mailto:infopexbit@gmail.com">
            infopexbit@gmail.com
          </a>
        </p>
      </section>

      <section className="card p-5">
        <h2 className="font-semibold text-main">Report a problem</h2>
        <p className="text-sm text-muted mt-1 mb-3">
          One note is enough. We include your name and company so we can reply.
        </p>
        <form onSubmit={submitReport} className="space-y-3">
          <textarea
            className="input min-h-[7rem]"
            placeholder="What went wrong?"
            value={report}
            onChange={(e) => setReport(e.target.value)}
          />
          <button type="submit" className="btn-primary" disabled={sending}>
            {sending ? 'Opening email…' : 'Send to Pexbit'}
          </button>
        </form>
      </section>
    </div>
  );
}
