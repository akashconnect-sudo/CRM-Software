import DashDragHandle, { findDashDropId } from './DashDragHandle';
import WidgetMenu from './WidgetMenu';

/**
 * Draggable dashboard card shell with three-dot options.
 */
export default function DashWidget({
  id,
  title,
  action = null,
  children,
  className = '',
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  draggingId,
  menuProps = null,
}) {
  const isDragging = draggingId === id;

  return (
    <div
      className={`dash-v2__card dash-widget ${className} ${isDragging ? 'is-dragging' : ''}`.trim()}
      onDragOver={(e) => {
        onDragOver?.(e, id);
        if (draggingId && draggingId !== id) {
          e.currentTarget.classList.add('is-dash-drop-target');
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          e.currentTarget.classList.remove('is-dash-drop-target');
        }
      }}
      onDrop={(e) => {
        e.currentTarget.classList.remove('is-dash-drop-target');
        onDrop?.(e, id);
      }}
      data-widget-id={id}
    >
      <div className="dash-v2__card-head dash-widget__head">
        <div className="dash-widget__title-row">
          <DashDragHandle
            id={id}
            label={title}
            className="dash-widget__handle"
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
            findDropId={findDashDropId}
            onDropOn={(targetId) => {
              const fake = {
                preventDefault() {},
                dataTransfer: { getData: () => id },
              };
              onDrop?.(fake, targetId);
            }}
          />
          <h2>{title}</h2>
          {isDragging ? <span className="dash-drag-holding-pill">Holding</span> : null}
        </div>
        <div className="dash-widget__actions">
          {action}
          {menuProps ? <WidgetMenu title={title} {...menuProps} /> : null}
        </div>
      </div>
      {children}
    </div>
  );
}
