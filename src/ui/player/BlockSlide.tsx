import { FlowBackground } from './FlowBackground';
import { cloneElement, isValidElement, useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactElement, ReactNode } from 'react';
import { fillTemplate } from '../../engine/copy';
import type { Block, CustomerStats, CustomSlide, Settings, WrapContext } from '../../engine/types';
import { QrImage, RewardQr } from './Reward';
import { ShareCard } from './ShareCard';
import { personaPaths } from './Slide';
import { Chart } from './Chart';
import { BUILDER, SHARE_COPY } from '../../engine/copy';

export interface BlockEditing {
  selectedIds: string[];
  onSelect(id: string | null, additive?: boolean): void; // additive: shift-click adds to or removes from the selection
  onCommit(id: string, box: Pick<Block, 'x' | 'y' | 'w' | 'h'>): void;
}

interface BlockSlideProps {
  slide: CustomSlide;
  vars: Record<string, string>;
  stats: CustomerStats;
  settings: Settings;
  ctx: WrapContext;
  active: boolean;
  editing?: BlockEditing; // flat editor: blocks can be selected, dragged and resized
  onShare?: () => void;
  rewardSlot?: ReactNode;
}

type Box = Pick<Block, 'x' | 'y' | 'w' | 'h'>;
const round = (value: number) => Math.round(value * 2) / 2;
type Guides = { x: number[]; y: number[] };

/**
 * Light snapping while dragging: edges and centres snap to the slide (edges, centre) and to other blocks.
 * Returns the snapped position and the guide lines to draw (in % of the slide).
 */
function snap(box: Box, others: Box[], threshold: { x: number; y: number }, resize: boolean): { box: Box; guides: Guides } {
  const guides: Guides = { x: [], y: [] };
  const next = { ...box };
  for (const axis of ['x', 'y'] as const) {
    const size = axis === 'x' ? 'w' : 'h';
    const targets = [0, 50, 100, ...others.flatMap((other) => [other[axis], other[axis] + other[size] / 2, other[axis] + other[size]])];
    // Resizing moves only the far edge; moving tries the near edge, the centre and the far edge.
    const anchors = resize ? [box[size]] : [0, box[size] / 2, box[size]];
    let best: { delta: number; line: number } | null = null;
    for (const anchor of anchors) {
      for (const target of targets) {
        const delta = target - (box[axis] + anchor);
        if (Math.abs(delta) <= threshold[axis] && (!best || Math.abs(delta) < Math.abs(best.delta))) best = { delta, line: target };
      }
    }
    if (best) {
      if (resize) next[size] = Math.max(3, box[size] + best.delta); else next[axis] = box[axis] + best.delta;
      guides[axis].push(best.line);
    }
  }
  return { box: next, guides };
}

export function BlockSlide({ slide, vars, stats, settings, ctx, active, editing, onShare, rewardSlot }: BlockSlideProps) {
  const [moving, setMoving] = useState<{ id: string; box: Box; guides: Guides } | null>(null);
  const drag = useRef<{ id: string; mode: 'move' | 'resize'; x: number; y: number; start: Box; frame: DOMRect; box: Box; minY: number; others: Box[] } | null>(null);

  function begin(event: ReactPointerEvent<HTMLElement>, block: Block, mode: 'move' | 'resize') {
    if (!editing || event.button !== 0) return;
    event.stopPropagation();
    if (event.shiftKey && mode === 'move') { editing.onSelect(block.id, true); return; }
    if (!editing.selectedIds.includes(block.id) || editing.selectedIds.length > 1) editing.onSelect(block.id);
    const slideElement = event.currentTarget.closest('.story-block-slide');
    const frame = slideElement?.getBoundingClientRect();
    if (!frame) return;
    // Blocks stay below the story progress lines (+3px), like on the customer's phone.
    const line = slideElement?.closest('.story-frame')?.querySelector('.story-progress')?.getBoundingClientRect();
    const minY = line ? Math.ceil((line.bottom + 3 - frame.top) / frame.height * 200) / 2 : 0;
    const start = { x: block.x, y: block.y, w: block.w, h: block.h };
    const others = slide.blocks.filter((entry) => entry.id !== block.id);
    drag.current = { id: block.id, mode, x: event.clientX, y: event.clientY, start, frame, box: start, minY, others };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event: ReactPointerEvent<HTMLElement>) {
    const current = drag.current;
    if (!current) return;
    const dx = (event.clientX - current.x) / current.frame.width * 100;
    const dy = (event.clientY - current.y) / current.frame.height * 100;
    const { start } = current;
    const raw = current.mode === 'move'
      ? { ...start, x: start.x + dx, y: start.y + dy }
      : { ...start, w: Math.max(4, start.w + dx), h: Math.max(3, start.h + dy) };
    // About 6 screen pixels of pull; hold Alt to place freely.
    const threshold = event.altKey ? { x: 0, y: 0 } : { x: 600 / current.frame.width, y: 600 / current.frame.height };
    const snapped = snap(raw, current.others, threshold, current.mode === 'resize');
    const box = { x: round(snapped.box.x), y: round(snapped.box.y), w: round(snapped.box.w), h: round(snapped.box.h) };
    if (current.mode === 'move') box.y = Math.max(current.minY, box.y);
    current.box = box;
    setMoving({ id: current.id, box, guides: snapped.guides });
  }

  function end() {
    const current = drag.current;
    drag.current = null;
    setMoving(null);
    if (current && editing && JSON.stringify(current.box) !== JSON.stringify(current.start)) editing.onCommit(current.id, current.box);
  }

  const allVars = withValues(vars, settings);
  const background = slide.bgImageId ? settings.backgrounds?.find((entry) => entry.id === slide.bgImageId)?.src : undefined;

  function content(block: Block): ReactNode {
    const text = fillTemplate(block.text ?? '', allVars);
    const named = block.colorId && settings.colors?.find((color) => color.id === block.colorId)?.value;
    const style: CSSProperties = {
      fontSize: `${block.size ?? 8}cqw`,
      fontWeight: block.weight ?? 700,
      textAlign: block.align ?? 'left',
      color: named || block.color || undefined,
      fontStyle: block.italic ? 'italic' : undefined,
      textTransform: block.uppercase ? 'uppercase' : undefined,
    };
    const outline = block.outlineColorId || block.outline ? namedColor(settings, block.outlineColorId, block.outline) : '';
    if (outline && outline !== 'transparent') {
      // Stroke painted under the fill, so the letters keep their shape and get a clean outer edge.
      style.WebkitTextStroke = `${(block.outlineWidth ?? 0.6) * 2}cqw ${outline}`;
      style.paintOrder = 'stroke fill';
    }
    switch (block.kind) {
      case 'text':
        return <p className="story-block__text" style={style}>{text}</p>;
      case 'number':
        return (
          <p className="story-block__text story-block__number" style={{ color: 'var(--story-accent)', ...style }}>
            {block.anim === 'none' ? text : <CountText text={text} active={active} ms={block.animMs ?? 1200} delay={delayOf(block)} />}
          </p>
        );
      case 'chart':
        return <div className="story-block__chart" style={block.colorId || block.color ? { '--story-fg': namedColor(settings, block.colorId, block.color), '--story-accent': namedColor(settings, block.colorId, block.color) } as CSSProperties : undefined}><Chart stats={stats} type={block.chartType} data={block.chartData} active={active && block.anim !== 'none'} showValues={block.chartValues} showLabels={block.chartLabels ?? true} /></div>;
      case 'shape':
        return <Shape block={block} settings={settings} />;
      case 'image': {
        const src = (block.imageId && settings.images?.find((image) => image.id === block.imageId)?.src) || block.src || settings.logo;
        return src ? <img className="story-block__image" src={src} alt="" /> : editing && <span className="story-block__placeholder">{BUILDER.noImage}</span>;
      }
      case 'qr': {
        // Owner's own link or text (variables filled in); empty = the customer's reward link.
        const dark = namedColor(settings, block.colorId, block.color || '#111111');
        const light = namedColor(settings, block.fillColorId, block.fill || '#ffffff');
        if (text.trim()) return <div className="reward-qr"><QrImage url={text.trim()} width={480} margin={1} dark={dark} light={light} /></div>;
        const slot = isValidElement(rewardSlot) ? rewardSlot : <RewardQr code={stats.rewardCode} rewardUrl={null} />;
        return cloneElement(slot as ReactElement<{ dark?: string; light?: string; caption?: boolean }>, { dark, light, caption: false });
      }
      case 'icon':
        return (
          <svg className="story-block__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={personaPaths[stats.persona]} />
          </svg>
        );
      case 'share':
        return (
          <div className="story-block__share">
            <div className="story-share-preview"><ShareCard stats={stats} settings={settings} ctx={ctx} preview /></div>
            {onShare && <button className="story-action" type="button" onClick={onShare}>{text || SHARE_COPY.share}</button>}
          </div>
        );
    }
  }

  return (
    <section
      className="story-block-slide"
      aria-live="polite"
      data-editing={editing ? '' : undefined}
      data-transition={slide.transition ?? 'fade'}
      onPointerDown={editing ? () => editing.onSelect(null) : undefined}
    >
      {slide.flow && <FlowBackground flow={slide.flow} />}
      {background && <img className="story-block-slide__bg" src={background} alt="" />}
      {slide.blocks.map((block, index) => {
        const box = moving?.id === block.id ? moving.box : block;
        const selected = !!editing?.selectedIds.includes(block.id);
        return (
          <div
            key={block.id}
            className={`story-block story-block--${block.kind}`}
            data-selected={selected ? '' : undefined}
            data-anim={block.anim ?? 'rise'}
            style={{
              left: `${box.x}%`, top: `${box.y}%`, width: `${box.w}%`, height: `${box.h}%`,
              rotate: block.rotation ? `${block.rotation}deg` : undefined,
              opacity: block.opacity ?? undefined,
              animationDelay: `${delayOf(block, index)}ms`,
              animationDuration: block.animMs && block.kind !== 'number' && block.kind !== 'chart' ? `${block.animMs}ms` : undefined,
              '--anim-ms': `${block.animMs ?? 1200}ms`,
              '--anim-delay': `${delayOf(block, index)}ms`,
            } as CSSProperties}
            onPointerDown={editing ? (event) => begin(event, block, 'move') : undefined}
            onPointerMove={editing ? move : undefined}
            onPointerUp={editing ? end : undefined}
            onPointerCancel={editing ? end : undefined}
          >
            {block.kind !== 'shape' && <BlockBox block={block} settings={settings} />}
            {content(block)}
            {selected && editing?.selectedIds.length === 1 && (
              <span
                className="story-block__resize"
                onPointerDown={(event) => begin(event, block, 'resize')}
                onPointerMove={move}
                onPointerUp={end}
                onPointerCancel={end}
              />
            )}
          </div>
        );
      })}
      {moving && moving.guides.x.map((x) => <span key={`x${x}`} className="story-guide story-guide--x" style={{ left: `${x}%` }} />)}
      {moving && moving.guides.y.map((y) => <span key={`y${y}`} className="story-guide story-guide--y" style={{ top: `${y}%` }} />)}
    </section>
  );
}

export function blockVars(base: Record<string, string>, examples?: Record<string, string>) {
  return examples ? { ...base, ...Object.fromEntries(Object.entries(examples).filter(([, value]) => value !== '')) } : base;
}

/** Named values of the Wrap ({name}) fill in like customer data and win over it. */
export function withValues(vars: Record<string, string>, settings: Settings) {
  return settings.values?.length ? { ...vars, ...Object.fromEntries(settings.values.map((entry) => [entry.name, entry.value])) } : vars;
}

/** Entrance delay: the owner's own, or a stagger by position in the slide. */
function delayOf(block: Block, index = 0) {
  return block.animDelay ?? 120 + index * 90;
}

/**
 * Counts the first number in the text up from zero (keeps prefix, suffix, decimals and thousands commas),
 * e.g. "€1,648.55", "2.3 times", "62%". Text without a number is shown as is.
 */
function CountText({ text, active, ms, delay }: { text: string; active: boolean; ms: number; delay: number }) {
  const match = /^(\D*?)(\d[\d,]*(?:\.\d+)?)([\s\S]*)$/.exec(text);
  const target = match ? Number(match[2].replace(/,/g, '')) : 0;
  const decimals = match?.[2].split('.')[1]?.length ?? 0;
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!match || !active || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setValue(0);
    let frame = 0;
    const began = performance.now() + delay;
    function tick(now: number) {
      const t = Math.max(0, Math.min(1, (now - began) / Math.max(1, ms)));
      setValue(target * (1 - (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, target, ms, delay, !match]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!match) return <>{text}</>;
  const shown = value.toLocaleString('en-IE', { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: match[2].includes(',') });
  return (
    <>
      <span className="story-count-motion" aria-hidden="true">{match[1]}{active ? shown : match[2]}{match[3]}</span>
      <span className="story-count-static">{text}</span>
    </>
  );
}

const namedColor = (settings: Settings, id: string | undefined, fallback: string | undefined) =>
  (id && settings.colors?.find((color) => color.id === id)?.value) || fallback || 'transparent';

/** Rectangle, ellipse, triangle or line; border width is % of the slide width. */
function Shape({ block, settings }: { block: Block; settings: Settings }) {
  const fill = namedColor(settings, block.fillColorId, block.fill);
  const stroke = namedColor(settings, block.strokeColorId, block.stroke);
  const width = `${block.strokeWidth ?? 0}cqw`;
  const kind = block.shape ?? 'rect';
  if (kind === 'line') return <span className="story-shape story-shape--line" style={{ height: `max(1px, ${block.strokeWidth ?? 1}cqw)`, background: stroke !== 'transparent' ? stroke : fill }} />;
  if (kind === 'triangle') {
    return (
      <svg className="story-shape" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polygon points="50,2 98,98 2,98" fill={fill} stroke={stroke} strokeLinejoin="round" vectorEffect="non-scaling-stroke" style={{ strokeWidth: width }} />
      </svg>
    );
  }
  const radius = kind === 'ellipse' ? '50%' : `calc(min(${block.w}cqw, ${block.h}cqh) * ${(block.radius ?? 0) / 100})`;
  return <span className="story-shape" style={{ background: fill, border: stroke !== 'transparent' ? `${width} solid ${stroke}` : undefined, borderRadius: radius }} />;
}

/** Optional background box behind a block: colour, transparency, rounded corners, soft edges. */
function BlockBox({ block, settings }: { block: Block; settings: Settings }) {
  if (!block.boxFillColorId && !block.boxFill) return null;
  const fill = namedColor(settings, block.boxFillColorId, block.boxFill);
  const pad = block.boxPad ?? 2;
  const soft = block.boxSoft ?? 0;
  return (
    <span
      className="story-block__box"
      aria-hidden="true"
      style={{
        inset: `-${pad}cqw`,
        background: fill,
        opacity: block.boxOpacity ?? 1,
        borderRadius: `${block.boxRadius ?? 3}cqw`,
        filter: soft ? `blur(${soft}cqw)` : undefined,
      }}
    />
  );
}
