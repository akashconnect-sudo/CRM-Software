import { useEffect, useRef, useState } from 'react';
import { organizationSettingsApi } from '../../api';
import { useOrgSettings } from '../../context/OrgSettingsContext';
import { clearBrandLogoSetupPending } from '../../utils/brandLogoSetup';
import brand from '../../config/brand';

/**
 * Centered post-signup step for Super Admin: upload company brand logo or skip.
 * Mounted in Layout so auth → dashboard handoff stays smooth (no login remount glitch).
 */
export default function BrandLogoOnboarding({ open, onDone }) {
  const org = useOrgSettings();
  const inputRef = useRef(null);
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!open) {
      setVisible(false);
      return undefined;
    }
    const id = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  const finish = () => {
    clearBrandLogoSetupPending();
    setVisible(false);
    window.setTimeout(() => onDone?.(), 220);
  };

  const readFileAsDataUrl = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Could not read file'));
      reader.readAsDataURL(file);
    });

  const onPickFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const type = String(file.type || '').toLowerCase();
    if (type !== 'image/png' && type !== 'image/webp') {
      setError('Use a PNG or WebP file only.');
      return;
    }
    if (file.size > 500 * 1024) {
      setError('Keep the logo under 500KB.');
      return;
    }
    setError('');
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setPreview(dataUrl);
    } catch {
      setError('Could not read that file. Try another PNG or WebP.');
    }
  };

  const onContinue = async () => {
    if (!preview) {
      setError('Add your logo first, or tap Skip for now.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await organizationSettingsApi.uploadLogo({ dataUrl: preview });
      org?.setSettingsLocal?.(res.data.data);
      await org?.refresh?.();
      finish();
    } catch (err) {
      setError(err.response?.data?.message || 'Upload failed. Try again or skip.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={`brand-logo-setup ${visible ? 'is-visible' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="brand-logo-setup-title"
    >
      <div className="brand-logo-setup__backdrop" aria-hidden="true" />
      <div className="brand-logo-setup__card">
        <p className="brand-logo-setup__kicker">Workspace branding</p>
        <h2 id="brand-logo-setup-title">Add your brand logo</h2>
        <p className="brand-logo-setup__lead">
          Your team will see this mark in the workspace. PNG or WebP, under 500KB. You can change it
          later in Settings (Super Admin only).
        </p>

        <div className="brand-logo-setup__stage" aria-live="polite">
          <div className="brand-logo-setup__plate">
            {preview ? (
              <img src={preview} alt="Your brand logo preview" />
            ) : (
              <img src={brand.logo.light} alt="" className="brand-logo-setup__pexbit" />
            )}
          </div>
          <p className="brand-logo-setup__plate-caption">
            {preview ? 'Preview on a white plate' : 'No custom logo yet'}
          </p>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/webp,.png,.webp"
          className="sr-only"
          onChange={onPickFile}
          disabled={busy}
        />

        <div className="brand-logo-setup__actions">
          <button
            type="button"
            className="brand-logo-setup__btn brand-logo-setup__btn--ghost"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            {preview ? 'Change file' : 'Upload logo'}
          </button>
          <button
            type="button"
            className="brand-logo-setup__btn brand-logo-setup__btn--primary"
            disabled={busy || !preview}
            onClick={onContinue}
          >
            {busy ? 'Saving…' : 'Continue'}
          </button>
        </div>

        <button type="button" className="brand-logo-setup__skip" disabled={busy} onClick={finish}>
          Skip for now
        </button>

        {error ? (
          <p className="brand-logo-setup__error" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
