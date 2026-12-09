import { useEffect, useRef, useState } from 'react';
import { organizationSettingsApi } from '../../api';
import { useOrgSettings } from '../../context/OrgSettingsContext';
import brand from '../../config/brand';

/** Super Admin only: upload / replace / remove company brand logo. */
export default function CompanyBrandLogoCard() {
  const org = useOrgSettings();
  const inputRef = useRef(null);
  const [logoUrl, setLogoUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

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
      setMessage('Only PNG or WebP files are allowed.');
      return;
    }
    if (file.size > 500 * 1024) {
      setMessage('Logo must be under 500KB.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const res = await organizationSettingsApi.uploadLogo({ dataUrl });
      const next = res.data?.data?.branding?.logoUrl || dataUrl;
      org?.setSettingsLocal?.(res.data.data);
      await org?.refresh?.();
      setLogoUrl(next);
      setMessage('Brand logo updated. Your team will see it in the top bar.');
    } catch (err) {
      setMessage(err.response?.data?.message || 'Logo upload failed');
    } finally {
      setBusy(false);
    }
  };

  const onRemove = async () => {
    setBusy(true);
    setMessage('');
    try {
      const res = await organizationSettingsApi.update({ branding: { logoUrl: null } });
      org?.setSettingsLocal?.(res.data.data);
      await org?.refresh?.();
      setLogoUrl('');
      setMessage('Brand logo removed. Top bar shows your initials again.');
    } catch (err) {
      setMessage(err.response?.data?.message || 'Could not remove logo');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card-surface p-5 space-y-4 border-2 border-primary-500/25" aria-labelledby="brand-logo-card-title">
      <div>
        <h2 id="brand-logo-card-title" className="text-lg font-semibold text-main">
          Your brand logo
        </h2>
        <p className="text-sm text-muted mt-1">
          Upload your company mark (PNG or WebP, max 500KB). It replaces the empty avatar on the top-right for
          everyone in this workspace. Sidebar keeps the {brand.shortName} product mark.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <div className="h-14 min-w-[3.5rem] px-3 rounded-xl bg-white border border-default flex items-center justify-center">
          {logoUrl ? (
            <img src={logoUrl} alt="Company brand logo" className="max-h-10 max-w-[10rem] object-contain" />
          ) : (
            <span className="text-xs text-muted">No logo</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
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
            className="btn-primary text-sm"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            {busy ? 'Uploading…' : logoUrl ? 'Change logo' : 'Upload logo'}
          </button>
          {logoUrl ? (
            <button type="button" className="btn-secondary text-sm" disabled={busy} onClick={onRemove}>
              Remove
            </button>
          ) : null}
        </div>
      </div>

      {message ? <p className="text-sm text-muted">{message}</p> : null}
    </section>
  );
}
