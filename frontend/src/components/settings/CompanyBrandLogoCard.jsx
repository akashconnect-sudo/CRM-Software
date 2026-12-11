import { useEffect, useRef, useState } from 'react';
import { organizationSettingsApi } from '../../api';
import { useOrgSettings } from '../../context/OrgSettingsContext';
import { useToast } from '../../context/ToastContext';
import ConfirmDialog from '../ConfirmDialog';
import brand from '../../config/brand';
import { getApiErrorMessage } from '../../utils/apiError';

/** Super Admin only: upload / replace / remove company brand logo. */
export default function CompanyBrandLogoCard() {
  const org = useOrgSettings();
  const toast = useToast();
  const inputRef = useRef(null);
  const [logoUrl, setLogoUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    setLogoUrl(org?.settings?.branding?.logoUrl || org?.logoUrl || '');
  }, [org?.settings?.branding?.logoUrl, org?.logoUrl]);

  const readFileAsDataUrl = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Could not read file'));
      reader.readAsDataURL(file);
    });

  const onPick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const type = String(file.type || '').toLowerCase();
    if (type !== 'image/png' && type !== 'image/webp') {
      toast.error('Only PNG or WebP files are allowed.');
      return;
    }
    if (file.size > 500 * 1024) {
      toast.error('Logo must be under 500KB.');
      return;
    }
    setBusy(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const res = await organizationSettingsApi.uploadLogo({ dataUrl });
      const next = res.data?.data?.branding?.logoUrl || dataUrl;
      org?.setSettingsLocal?.(res.data.data);
      await org?.refresh?.();
      setLogoUrl(next);
      toast.success('Brand logo updated');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Logo upload failed'));
    } finally {
      setBusy(false);
    }
  };

  const onRemove = async () => {
    setBusy(true);
    try {
      const res = await organizationSettingsApi.update({ branding: { logoUrl: null } });
      org?.setSettingsLocal?.(res.data.data);
      await org?.refresh?.();
      setLogoUrl('');
      setConfirmRemove(false);
      toast.success('Brand logo removed');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not remove logo'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="settings-block" aria-labelledby="brand-logo-card-title">
      <header className="settings-block__head">
        <div>
          <h2 id="brand-logo-card-title" className="settings-block__title">
            Your brand logo
          </h2>
          <p className="settings-block__sub">
            PNG or WebP, max 500KB. Shows in the top bar for your team. Sidebar keeps the{' '}
            {brand.shortName} mark.
          </p>
        </div>
      </header>

      <div className="settings-logo-row">
        <div className="settings-logo-plate" aria-label="Logo preview on white plate">
          {logoUrl ? (
            <img src={logoUrl} alt="Company brand logo" />
          ) : (
            <img src={brand.logo.light} alt="" className="settings-logo-plate__fallback" />
          )}
        </div>
        <div className="settings-logo-row__meta">
          <p className="text-sm font-semibold text-main">
            {logoUrl ? 'Custom logo active' : 'Using default mark until you upload'}
          </p>
          <p className="text-xs text-muted mt-1">
            Preview sits on a white plate so dark and light logos stay clear.
          </p>
          <div className="flex flex-wrap gap-2 mt-3">
            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/webp,.png,.webp"
              className="sr-only"
              onChange={onPick}
              disabled={busy}
            />
            <button
              type="button"
              className="btn-primary text-sm font-bold"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
            >
              {busy ? 'Uploading…' : logoUrl ? 'Change logo' : 'Upload logo'}
            </button>
            {logoUrl ? (
              <button
                type="button"
                className="btn-secondary text-sm"
                disabled={busy}
                onClick={() => setConfirmRemove(true)}
              >
                Remove
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmRemove}
        title="Remove brand logo?"
        body="The top bar will show initials again until you upload a new logo."
        confirmLabel="Remove logo"
        confirming={busy}
        onCancel={() => !busy && setConfirmRemove(false)}
        onConfirm={onRemove}
      />
    </section>
  );
}
