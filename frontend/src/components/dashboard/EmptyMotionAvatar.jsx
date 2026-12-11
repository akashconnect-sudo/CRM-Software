/**
 * Shown inside a dashboard widget when it has no data yet.
 * Disappears as soon as the parent renders real content instead.
 */
export default function EmptyMotionAvatar({
  label = 'Waiting for data…',
  hint = 'This card fills when records arrive',
}) {
  return (
    <div className="dash-empty-motion" role="status" aria-live="polite">
      <div className="dash-empty-motion__stage" aria-hidden="true">
        <span className="dash-empty-motion__walker">
          <span className="dash-empty-motion__head" />
          <span className="dash-empty-motion__body" />
          <span className="dash-empty-motion__leg dash-empty-motion__leg--l" />
          <span className="dash-empty-motion__leg dash-empty-motion__leg--r" />
          <span className="dash-empty-motion__arm dash-empty-motion__arm--l" />
          <span className="dash-empty-motion__arm dash-empty-motion__arm--r" />
        </span>
        <span className="dash-empty-motion__shadow" />
        <span className="dash-empty-motion__path" />
      </div>
      <p className="dash-empty-motion__label">{label}</p>
      <p className="dash-empty-motion__hint">{hint}</p>
    </div>
  );
}
