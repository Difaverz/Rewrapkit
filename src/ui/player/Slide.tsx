import { useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { fillTemplate, formatNumber, MONTHS, PLAYER, SHARE_COPY } from '../../engine/copy';
import type { CustomerStats, Persona, Settings, SlideText, WrapContext } from '../../engine/types';
import { ShareCard } from './ShareCard';

const personaPaths: Record<Persona, string> = {
  vroegeVogel: 'M2 19h20M6 17a6 6 0 0 1 12 0M12 3v3M4.2 9.2l2 2m13.6-2-2 2',
  nachtuil: 'M20.9 14.7A9.1 9.1 0 0 1 9.3 3.1a9.1 9.1 0 1 0 11.6 11.6Z',
  weekendStrijder: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm3-2v4m8-4v4M3 10h18m-9 5h1m4 0h1m-6 3h1m4 0h1',
  nietTeStoppen: 'M12 22c-4.4 0-7.5-2.9-7.5-7 0-2.3 1.1-4.3 3.2-6.1.1 2 1 3.1 2.2 3.8 2-2.4 2.8-5.3 2-9.7 4.7 3.8 7.6 7.3 7.6 11.8C19.5 19 16.4 22 12 22Zm0 0c-1.6 0-2.8-1-2.8-2.5 0-1.2.9-2.4 2.8-3.8 1.9 1.4 2.8 2.6 2.8 3.8 0 1.5-1.2 2.5-2.8 2.5Z',
  trouweFan: 'M20.8 5.2a5 5 0 0 0-7.1 0L12 6.9l-1.7-1.7a5 5 0 0 0-7.1 7.1l1.7 1.7 7.1 7 7.1-7 1.7-1.7a5 5 0 0 0 0-7.1Z',
};

interface SlideProps {
  slide: SlideText;
  stats: CustomerStats;
  settings: Settings;
  ctx: WrapContext;
  active: boolean;
  onShare?: () => void;
  rewardSlot?: ReactNode;
}

function AnimatedCount({ count, active }: { count: number; active: boolean }) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!active || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const began = performance.now();
    let frame: number;
    function tick(now: number) {
      const elapsed = Math.min(1, (now - began) / 1200);
      setValue(Math.round(count * (1 - (1 - elapsed) ** 3)));
      if (elapsed < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, count]);

  return (
    <span aria-hidden="true" className="story-slide__number">
      <span className="story-count-motion">{formatNumber(value, 0)}</span>
      <span className="story-count-static">{formatNumber(count, 0)}</span>
    </span>
  );
}

function MonthChart({ stats }: { stats: CustomerStats }) {
  const maximum = Math.max(1, ...stats.months);
  return (
    <div className="story-months" aria-hidden="true">
      {stats.months.map((count, month) => (
        <div className="story-month" key={month} data-highlight={month === stats.topMonth}>
          <div className="story-month__track">
            <div className="story-month__bar" style={{
              '--bar-height': `${count / maximum * 100}%`,
              '--bar-delay': `${month * 45}ms`,
            } as CSSProperties} />
          </div>
          <span>{MONTHS[month].charAt(0).toUpperCase()}</span>
        </div>
      ))}
    </div>
  );
}

export function Slide({ slide, stats, settings, ctx, active, onShare, rewardSlot }: SlideProps) {
  let visual: ReactNode;
  switch (slide.id) {
    case 'intro':
      visual = settings.logo
        ? <img className="story-slide__logo" src={settings.logo} alt="" />
        : (
          <div className="story-slide__intro" aria-hidden="true">
            <strong>{ctx.year}</strong>
            <span>{settings.businessName}</span>
          </div>
        );
      break;
    case 'totaal':
      visual = <AnimatedCount count={stats.count} active={active} />;
      break;
    case 'favoriet':
      visual = <span className="story-slide__sticker" data-length={stickerLength(stats.topItem)} aria-hidden="true">{stats.topItem}</span>;
      break;
    case 'ritme':
      visual = (
        <svg
          className="story-slide__persona-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d={personaPaths[stats.persona]} />
        </svg>
      );
      break;
    case 'topmaand':
      visual = <MonthChart stats={stats} />;
      break;
    case 'rang':
      visual = (
        <span className="story-slide__rank" data-first={stats.rank === 1} aria-hidden="true">
          {stats.rank === 1 ? '#1' : fillTemplate(PLAYER.top, { top: formatNumber(stats.topPercent, 0) })}
        </span>
      );
      break;
    case 'cadeau':
      visual = rewardSlot ?? (
        <span className="story-slide__code">{fillTemplate(SHARE_COPY.code, { code: stats.rewardCode })}</span>
      );
      break;
    case 'deelkaart':
      visual = (
        <div className="story-share-preview">
          <ShareCard stats={stats} settings={settings} ctx={ctx} preview />
        </div>
      );
      break;
  }

  return (
    <section className={`story-slide story-slide--${slide.id}`} aria-live="polite">
      <div className="story-slide__visual">{visual}</div>
      <div className="story-slide__copy">
        <h1 className="story-slide__title">{slide.title}</h1>
        {slide.subtitle && (slide.id !== 'intro' || slide.subtitle !== PLAYER.start) && (
          <p className="story-slide__subtitle">{slide.subtitle}</p>
        )}
        {slide.id === 'deelkaart' && onShare && (
          <button className="story-action" type="button" onClick={onShare}>{SHARE_COPY.share}</button>
        )}
      </div>
    </section>
  );
}

// Longer favourite names get a smaller sticker so words wrap between words, not inside them.
function stickerLength(text: string | null): 'short' | 'medium' | 'long' {
  const longestWord = Math.max(0, ...(text ?? '').split(/\s+/).map((word) => word.length));
  const length = (text ?? '').length;
  if (length > 22 || longestWord > 11) return 'long';
  if (length > 12 || longestWord > 8) return 'medium';
  return 'short';
}
