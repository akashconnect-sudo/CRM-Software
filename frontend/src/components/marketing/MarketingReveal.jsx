import { useEffect, useRef, useState } from 'react';

/**
 * Scroll / mount reveal for marketing pages.
 * Adds entrance animation when element enters viewport.
 */
export default function MarketingReveal({
  as = 'div',
  className = '',
  delay = 0,
  style,
  children,
  ...rest
}) {
  const Component = as;
  const ref = useRef(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setShown(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Component
      ref={ref}
      className={`mkt-reveal ${shown ? 'mkt-reveal--in' : ''} ${className}`.trim()}
      style={{ '--mkt-delay': `${delay}ms`, ...style }}
      {...rest}
    >
      {children}
    </Component>
  );
}
