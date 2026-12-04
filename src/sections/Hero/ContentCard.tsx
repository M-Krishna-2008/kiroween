import { Button } from '../../components/Button';
import { EVENT } from '../../content/event';

export interface ContentCardRefs {
  cardRef: React.RefObject<HTMLElement>;
  eyebrowRef: React.RefObject<HTMLParagraphElement>;
  titleRef: React.RefObject<HTMLHeadingElement>;
  taglineRef: React.RefObject<HTMLParagraphElement>;
  chipsRef: React.RefObject<HTMLUListElement>;
  ctaRef: React.RefObject<HTMLDivElement>;
}

interface ContentCardProps {
  cardRef: React.RefObject<HTMLElement>;
  eyebrowRef: React.RefObject<HTMLParagraphElement>;
  titleRef: React.RefObject<HTMLHeadingElement>;
  taglineRef: React.RefObject<HTMLParagraphElement>;
  chipsRef: React.RefObject<HTMLUListElement>;
  ctaRef: React.RefObject<HTMLDivElement>;
  titleFlickerActive: boolean;
}

export function ContentCard({
  cardRef,
  eyebrowRef,
  titleRef,
  taglineRef,
  chipsRef,
  ctaRef,
  titleFlickerActive,
}: ContentCardProps) {
  const letters = EVENT.title.split('');

  return (
    <article
      ref={cardRef}
      className="hero-card"
      aria-labelledby="hero-title"
    >
      <p ref={eyebrowRef} className="hero-eyebrow">
        {EVENT.eyebrow}
      </p>

      <h1
        id="hero-title"
        ref={titleRef}
        className={`hero-title wordmark${titleFlickerActive ? ' hero-title--flicker' : ''}`}
        aria-label={EVENT.title}
      >
        {letters.map((char, index) => (
          <span
            key={index}
            className="hero-title-char"
            aria-hidden="true"
          >
            {char}
          </span>
        ))}
      </h1>

      <p ref={taglineRef} className="hero-tagline">
        {EVENT.tagline}
      </p>

      <ul
        ref={chipsRef}
        className="hero-chips"
        aria-label="Event details"
      >
        {EVENT.chips.map((chip) => (
          <li key={chip} className="hero-chip">
            {chip}
          </li>
        ))}
      </ul>

      <div ref={ctaRef} className="hero-cta-wrap">
        <Button href={EVENT.cta.href} size="lg">
          {EVENT.cta.label}
        </Button>
      </div>
    </article>
  );
}
