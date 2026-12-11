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
      onDragOver={(e) => onDragOver?.(e, id)}
      onDrop={(e) => onDrop?.(e, id)}
      data-widget-id={id}
    >
      <div className="dash-v2__card-head dash-widget__head">
        <div className="dash-widget__title-row">
          <button
            type="button"
            className="dash-widget__handle"
            title="Move card"
            aria-label={`Move ${title}`}
            draggable
            onDragStart={(e) => {
              e.stopPropagation();
              onDragStart?.(e, id);
            }}
            onDragEnd={onDragEnd}
          >
            ⠿
          </button>
          <h2>{title}</h2>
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
