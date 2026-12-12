import { useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { fillTemplate, formatNumber, MONTHS, PLAYER, SHARE_COPY } from '../../engine/copy';
import type { CustomerStats, Persona, Settings, SlideText, WrapContext } from '../../engine/types';
import { ShareCard } from './ShareCard';

const personaEmoji: Record<Persona, string> = {
  vroegeVogel: '🐦',
  nachtuil: '🦉',
  weekendStrijder: '⚡',
  nietTeStoppen: '🔥',
  trouweFan: '💜',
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
      visual = <span className="story-slide__sticker" aria-hidden="true">{stats.topItem}</span>;
      break;
    case 'ritme':
      visual = <span className="story-slide__emoji" aria-hidden="true">{personaEmoji[stats.persona]}</span>;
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
