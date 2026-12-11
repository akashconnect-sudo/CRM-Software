import { useEffect, useState } from 'react';
import { ivrApi } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { userCanAccessIVR } from '../../utils/planAccess';
import { getApiErrorMessage } from '../../utils/apiError';
import brand from '../../config/brand';

const PROVIDER_FIELDS = {
  EXOTEL: [
    { key: 'apiKey', label: 'Account key' },
    { key: 'apiSecret', label: 'Account token' },
    { key: 'instanceId', label: 'Account name' },
  ],
  KNOWLARITY: [
    { key: 'apiKey', label: 'Account key' },
    { key: 'apiSecret', label: 'Account secret (optional)' },
    { key: 'instanceId', label: 'Number / channel' },
  ],
  OZONETEL: [
    { key: 'apiKey', label: 'Account key' },
    { key: 'apiSecret', label: 'Account secret' },
    { key: 'instanceId', label: 'Campaign name' },
  ],
  MYOPERATOR: [
    { key: 'apiKey', label: 'Account token' },
    { key: 'instanceId', label: 'Company reference' },
  ],
  AMAZON_CONNECT: [
    { key: 'instanceId', label: 'Connect workspace' },
    { key: 'apiKey', label: 'Access key (optional)' },
    { key: 'apiSecret', label: 'Secret key (optional)' },
  ],
  OTHER: [
    { key: 'apiKey', label: 'Account key' },
    { key: 'apiSecret', label: 'Account secret' },
    { key: 'instanceId', label: 'Account reference' },
  ],
};

const PROVIDER_LABELS = {
  EXOTEL: 'Exotel',
  KNOWLARITY: 'Knowlarity',
  OZONETEL: 'Ozonetel',
  MYOPERATOR: 'MyOperator',
  AMAZON_CONNECT: 'Amazon Connect',
  OTHER: 'Other provider',
};

export default function IvrConnectionCard() {
  const { user, isSuperAdmin } = useAuth();
  const [meta, setMeta] = useState(null);
  const [providers, setProviders] = useState([]);
  const [form, setForm] = useState({
    provider: 'EXOTEL',
    apiKey: '',
    apiSecret: '',
    instanceId: '',
  });
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => {
    ivrApi
      .getIntegration()
      .then((res) => setMeta(res.data.data))
      .catch(() => setMeta(null));
    ivrApi
      .providers()
      .then((res) => setProviders(res.data.data || []))
      .catch(() => {});
  };

  useEffect(() => {
    if (isSuperAdmin) load();
  }, [isSuperAdmin]);

  if (!isSuperAdmin) return null;

  const integration = meta?.integration;
  const hasIvrModule = meta?.hasIvrModule;
  const fields = PROVIDER_FIELDS[form.provider] || PROVIDER_FIELDS.OTHER;
  const statusLabel =
    integration?.status === 'CONNECTED' || integration?.status === 'ACTIVE'
      ? 'Connected'
      : integration?.status
        ? 'Needs attention'
        : 'Not connected yet';

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const res = await ivrApi.saveIntegration(form);
      setMeta((m) => ({ ...m, integration: res.data.data }));
      setMessage('Saved. Use Test connection, then ask support if calls still do not appear.');
      load();
    } catch (err) {
      setMessage(getApiErrorMessage(err, 'Could not save calling setup.'));
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    setBusy(true);
    setMessage('');
    try {
      await ivrApi.testIntegration();
      setMessage('Connection looks good. Calls will show in Call Bridge.');
      load();
    } catch (err) {
      setMessage(getApiErrorMessage(err, 'Connection test failed. Check your account details.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="settings-block space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-main">Calling setup</h2>
        <p className="text-sm text-muted mt-1">
          Connect your phone provider so reps can call from the lead profile. Technical wiring is
          handled by {brand.shortName} support if you need help.
        </p>
      </div>

      {hasIvrModule && (
        <div
          className="rounded-xl border border-default p-4 space-y-2"
          style={{ background: 'var(--surface-hover)' }}
        >
          <p className="text-sm font-medium text-main">Built-in calling</p>
          <p className="text-xs text-muted">
            Status: <strong className="text-main">{statusLabel}</strong>
          </p>
          <p className="text-xs text-muted">
            Need go-live help? Email{' '}
            <a className="text-main underline" href={`mailto:${brand.supportEmail}`}>
              {brand.supportEmail}
            </a>
            .
          </p>
        </div>
      )}

      {(!hasIvrModule || integration?.mode === 'EXTERNAL') && (
        <form onSubmit={save} className="space-y-3">
          <p className="text-sm font-medium text-main">Your phone provider</p>
          <label className="block text-xs text-muted">
            Provider
            <select
              className="input mt-1 w-full"
              value={form.provider}
              onChange={(e) => setForm((f) => ({ ...f, provider: e.target.value }))}
            >
              {(providers.length ? providers : Object.keys(PROVIDER_FIELDS)).map((p) => (
                <option key={p} value={p}>
                  {PROVIDER_LABELS[p] || p}
                </option>
              ))}
            </select>
          </label>
          {fields.map((field) => (
            <label key={field.key} className="block text-xs text-muted">
              {field.label}
              <input
                className="input mt-1 w-full"
                type={
                  field.key.includes('Secret') || field.key === 'apiSecret' ? 'password' : 'text'
                }
                value={form[field.key] || ''}
                onChange={(e) => setForm((f) => ({ ...f, [field.key]: e.target.value }))}
                placeholder="Saved securely when present"
                autoComplete="off"
              />
            </label>
          ))}
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn-primary" disabled={busy}>
              Save connection
            </button>
            <button type="button" className="btn-secondary" disabled={busy} onClick={test}>
              Test connection
            </button>
          </div>
          {integration?.status && (
            <p className="text-xs text-muted">
              Status: <strong className="text-main">{statusLabel}</strong>
            </p>
          )}
        </form>
      )}

      {message && <p className="text-sm text-muted">{message}</p>}
      {userCanAccessIVR(user) && (
        <p className="text-xs text-subtle">Call Bridge is available for this workspace.</p>
      )}
    </section>
  );
}
