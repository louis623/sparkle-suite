import { prelaunchContent } from '@/lib/prelaunch/content'

export function PrelaunchPricing() {
  const { pricing } = prelaunchContent

  return (
    <section
      aria-labelledby="prelaunch-pricing-heading"
      className="ss-pricing"
      id="pricing"
    >
      <div className="ss-wrap">
        <div className="ss-pricing__panel">
          <div className="ss-pricing__head">
            <span className="ss-eyebrow">{pricing.eyebrow}</span>
            <h2 id="prelaunch-pricing-heading">{pricing.heading}</h2>
            <p>{pricing.body}</p>
          </div>
          <div className="ss-pricing__grid">
            <article className="ss-pricing-card ss-pricing-card--standard">
              <span className="ss-pricing-card__badge">{pricing.plan.badge}</span>
              <h3>{pricing.plan.label}</h3>
              <strong>{pricing.plan.price}</strong>
              <p>{pricing.plan.term}</p>
              <p>{pricing.plan.firstCheckout}</p>
            </article>
          </div>
          <div className="ss-pricing__bottom">
            <div>
              <span className="ss-pricing__included-label">
                Included in Sparkle Suite
              </span>
              <ul className="ss-pricing__included">
                {pricing.included.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="ss-pricing__cta">
              <p>{pricing.note}</p>
              <a className="ss-btn ss-btn--primary" href={pricing.cta.href}>
                {pricing.cta.label}
                <span aria-hidden="true" className="ss-arrow">
                  -&gt;
                </span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
