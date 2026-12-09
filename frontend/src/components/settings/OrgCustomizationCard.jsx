import { useEffect, useState } from 'react';
import { organizationSettingsApi } from '../../api';
import { useOrgSettings } from '../../context/OrgSettingsContext';
import { LEAD_STATUSES, STATUS_LABELS } from '../../utils/constants';
import brand from '../../config/brand';

const WIDGET_OPTIONS = [
  { id: 'stats', label: 'KPI stats' },
  { id: 'pipeline', label: 'Pipeline' },
  { id: 'followups', label: 'Follow-ups' },
  { id: 'sources', label: 'Lead sources' },
  { id: 'calls', label: 'Call desk' },
  { id: 'performance', label: 'Team performance' },
  { id: 'advisor', label: 'AI advisor' },
];

export default function OrgCustomizationCard() {
  const org = useOrgSettings();
  const [form, setForm] = useState({
    logoUrl: '',
    primaryColor: brand.primary,
    pipelineStages: { ...STATUS_LABELS },
    widgets: WIDGET_OPTIONS.map((w) => w.id),
    customFieldsText: '',
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!org?.settings) return;
    const s = org.settings;
    setForm({
      logoUrl: s.branding?.logoUrl || '',
      primaryColor: s.branding?.primaryColor || brand.primary,
      pipelineStages: { ...STATUS_LABELS, ...(s.pipelineStages || {}) },
      widgets: s.dashboard?.widgets?.length
        ? [...s.dashboard.widgets]
        : WIDGET_OPTIONS.map((w) => w.id),
      customFieldsText: (s.customFields || [])
        .map((f) => `${f.key}|${f.label}|${f.type || 'text'}`)
        .join('\n'),
    });
  }, [org?.settings]);

  const toggleWidget = (id) => {
    setForm((prev) => {
      const has = prev.widgets.includes(id);
      return {
        ...prev,
        widgets: has ? prev.widgets.filter((w) => w !== id) : [...prev.widgets, id],
      };
    });
  };

  const parseCustomFields = () =>
    form.customFieldsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, i) => {
        const [key, label, type] = line.split('|').map((p) => p.trim());
        return {
          id: key || `field_${i + 1}`,
          key: key || `field_${i + 1}`,
          label: label || key || `Field ${i + 1}`,
          type: type || 'text',
          required: false,
        };
      });

  const save = async () => {
    setSaving(true);
    setMessage('');
    try {
      const res = await organizationSettingsApi.update({
        branding: {
          logoUrl: form.logoUrl.trim() || null,
          primaryColor: form.primaryColor || null,
        },
        pipelineStages: form.pipelineStages,
        customFields: parseCustomFields(),
        dashboard: { widgets: form.widgets, layout: 'default' },
      });
      org?.setSettingsLocal?.(res.data.data);
      org?.refresh?.();
      setMessage('Organization customization saved');
    } catch (err) {
      setMessage(err.response?.data?.message || 'Could not save organization settings');
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    if (!window.confirm('Reset this organization to standard Pexbit CRM defaults?')) return;
    setSaving(true);
    setMessage('');
    try {
      const res = await organizationSettingsApi.reset();
      org?.setSettingsLocal?.(res.data.data);
      await org?.refresh?.();
      setMessage('Reset to Pexbit defaults');
    } catch (err) {
      setMessage(err.response?.data?.message || 'Reset failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card-surface p-5 space-y-4" aria-labelledby="org-custom-title">
      <div>
        <h2 id="org-custom-title" className="text-lg font-semibold text-main">
          Organization customization
        </h2>
        <p className="text-sm text-muted mt-1">
          Per-workspace branding, pipeline labels, dashboard widgets, and custom fields. Defaults keep the
          standard {brand.name} experience — no code forks.
        </p>
      </div>

      {message && <p className="text-sm text-muted">{message}</p>}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="text-muted">Logo URL</span>
          <input
            className="input mt-1 w-full"
            value={form.logoUrl}
            onChange={(e) => setForm((f) => ({ ...f, logoUrl: e.target.value }))}
            placeholder={brand.logo.light}
          />
        </label>
        <label className="block text-sm">
          <span className="text-muted">Primary color</span>
          <div className="mt-1 flex gap-2 items-center">
            <input
              type="color"
              value={form.primaryColor || brand.primary}
              onChange={(e) => setForm((f) => ({ ...f, primaryColor: e.target.value }))}
              className="h-10 w-12 rounded border border-default bg-transparent"
            />
            <input
              className="input flex-1"
              value={form.primaryColor}
              onChange={(e) => setForm((f) => ({ ...f, primaryColor: e.target.value }))}
              placeholder={brand.primary}
            />
          </div>
        </label>
      </div>

      <div>
        <h3 className="text-sm font-medium text-main mb-2">Pipeline stage names</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {LEAD_STATUSES.map((status) => (
            <label key={status} className="block text-sm">
              <span className="text-muted">{status}</span>
              <input
                className="input mt-1 w-full"
                value={form.pipelineStages[status] || ''}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    pipelineStages: { ...f.pipelineStages, [status]: e.target.value },
                  }))
                }
              />
            </label>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-sm font-medium text-main mb-2">Dashboard widgets</h3>
        <div className="flex flex-wrap gap-2">
          {WIDGET_OPTIONS.map((w) => {
            const on = form.widgets.includes(w.id);
            return (
              <button
                key={w.id}
                type="button"
                className={`btn-secondary text-xs px-3 py-1.5 ${on ? 'ring-1 ring-[var(--primary)]' : 'opacity-60'}`}
                onClick={() => toggleWidget(w.id)}
              >
                {on ? '✓ ' : ''}
                {w.label}
              </button>
            );
          })}
        </div>
      </div>

      <label className="block text-sm">
        <span className="text-muted">Custom fields (one per line: key|label|type)</span>
        <textarea
          className="input mt-1 w-full min-h-[96px] font-mono text-xs"
          value={form.customFieldsText}
          onChange={(e) => setForm((f) => ({ ...f, customFieldsText: e.target.value }))}
          placeholder={'budget|Budget|number\npriority|Priority|select'}
        />
      </label>

      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" disabled={saving} onClick={save}>
          {saving ? 'Saving…' : 'Save customization'}
        </button>
        <button type="button" className="btn-secondary" disabled={saving} onClick={reset}>
          Reset to defaults
        </button>
      </div>
    </section>
  );
}
