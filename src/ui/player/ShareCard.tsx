import { toPng } from 'html-to-image';
import { forwardRef, useMemo } from 'react';
import type { CSSProperties } from 'react';
import { DEFAULT_SLIDES, fillTemplate, slideTexts, slideVars } from '../../engine/copy';
import type { CustomerStats, Settings, WrapContext } from '../../engine/types';
import { storyPalette } from './palette';
import './share.css';

const width = 1080;
const height = 1920;

interface ShareCardProps {
  stats: CustomerStats;
  settings: Settings;
  ctx: WrapContext;
  preview?: boolean;
}

export const ShareCard = forwardRef<HTMLDivElement, ShareCardProps>(function ShareCard(
  { stats, settings, ctx, preview = false },
  ref,
) {
  const vars = slideVars(stats, settings, ctx);
  const slides = slideTexts(stats, settings, ctx);
  const title = slides.find((slide) => slide.id === 'deelkaart')?.title
    ?? fillTemplate(DEFAULT_SLIDES.deelkaart.title, vars);
  const total = slides.find((slide) => slide.id === 'totaal');
  const highlights = slides.filter(({ id }) => id === 'favoriet' || id === 'ritme' || id === 'topmaand');
  const logo = settings.logo?.startsWith('data:image/') ? settings.logo : undefined;
  const palette = useMemo(() => storyPalette(settings.brandColor, 'brand'), [settings.brandColor]);

  return (
    <div
      ref={ref}
      className={preview ? 'share-card share-card--preview' : 'share-card'}
      style={palette as CSSProperties}
      aria-hidden="true"
    >
      <header className="share-card__header">
        {logo && <img className="share-card__logo" src={logo} alt="" />}
        <h1>{title}</h1>
      </header>
      <div className="share-card__total">
        <strong>{vars.n}</strong>
        {total && <p>{total.title}</p>}
      </div>
      {highlights.length > 0 && (
        <ul className="share-card__highlights">
          {highlights.map((slide) => <li key={slide.id}><span>{slide.title}</span></li>)}
        </ul>
      )}
      <footer className="share-card__footer">{settings.businessName}</footer>
    </div>
  );
});

export async function shareCard(node: HTMLElement, firstName: string): Promise<void> {
  const dataUrl = await toPng(node, {
    pixelRatio: 1,
    width,
    height,
    cacheBust: true,
    skipFonts: true,
    style: { position: 'relative', left: '0', top: '0' },
  });
  const safeName = firstName.normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  const filename = safeName ? `wrapped-${safeName}.png` : 'wrapped.png';
  const bytes = Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(',') + 1)), (char) => char.charCodeAt(0));
  const file = new File([bytes], filename, { type: 'image/png' });

  try {
    const shareData = { files: [file] };
    if (navigator.canShare?.(shareData)) {
      await navigator.share(shareData);
      return;
    }
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') return;
  }

  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
  }
}
