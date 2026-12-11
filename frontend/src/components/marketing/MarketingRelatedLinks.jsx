import { Link } from 'react-router-dom';
import { SEO_RELATED_LINKS } from '../../constants/marketingSeo';

/** In-page interlinking block for marketing routes */
export default function MarketingRelatedLinks({ page = 'home', title = 'Keep exploring' }) {
  const links = SEO_RELATED_LINKS[page] || SEO_RELATED_LINKS.home;
  return (
    <section className="mkt-section mkt-section--inset" aria-labelledby="mkt-related-title">
      <div className="mkt-shell">
        <div className="mkt-section__head">
          <p className="mkt-kicker">On this site</p>
          <h2 id="mkt-related-title">{title}</h2>
        </div>
        <ul className="mkt-related-links">
          {links.map((item) => (
            <li key={item.to}>
              <Link to={item.to}>{item.label}</Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
