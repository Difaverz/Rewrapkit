import { useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { fillTemplate } from '../../engine/copy';
import type { Block, CustomerStats, CustomSlide, Settings, WrapContext } from '../../engine/types';
import { RewardQr } from './Reward';
import { ShareCard } from './ShareCard';
import { AnimatedCount, MonthChart, personaPaths } from './Slide';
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

export function BlockSlide({ slide, vars, stats, settings, ctx, active, editing, onShare, rewardSlot }: BlockSlideProps) {
  const [moving, setMoving] = useState<{ id: string; box: Box } | null>(null);
  const drag = useRef<{ id: string; mode: 'move' | 'resize'; x: number; y: number; start: Box; frame: DOMRect; box: Box; minY: number } | null>(null);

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
    drag.current = { id: block.id, mode, x: event.clientX, y: event.clientY, start, frame, box: start, minY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event: ReactPointerEvent<HTMLElement>) {
    const current = drag.current;
    if (!current) return;
    const dx = (event.clientX - current.x) / current.frame.width * 100;
    const dy = (event.clientY - current.y) / current.frame.height * 100;
    const { start } = current;
    current.box = current.mode === 'move'
      ? { ...start, x: round(start.x + dx), y: Math.max(current.minY, round(start.y + dy)) }
      : { ...start, w: Math.max(4, round(start.w + dx)), h: Math.max(3, round(start.h + dy)) };
    setMoving({ id: current.id, box: current.box });
  }

  function end() {
    const current = drag.current;
    drag.current = null;
    setMoving(null);
    if (current && editing && JSON.stringify(current.box) !== JSON.stringify(current.start)) editing.onCommit(current.id, current.box);
  }

  const allVars = withValues(vars, settings);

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
    switch (block.kind) {
      case 'text':
        return <p className="story-block__text" style={style}>{text}</p>;
      case 'number': {
        const count = /^[\d,]+$/.test(text) ? Number(text.replace(/,/g, '')) : null;
        return (
          <p className="story-block__text story-block__number" style={{ color: 'var(--story-accent)', ...style }}>
            {count === null ? text : <AnimatedCount count={count} active={active} />}
          </p>
        );
      }
      case 'chart':
        return <MonthChart stats={stats} />;
      case 'image': {
        const src = (block.imageId && settings.images?.find((image) => image.id === block.imageId)?.src) || block.src || settings.logo;
        return src ? <img className="story-block__image" src={src} alt="" /> : editing && <span className="story-block__placeholder">{BUILDER.noImage}</span>;
      }
      case 'qr':
        return rewardSlot ?? <RewardQr code={stats.rewardCode} rewardUrl={null} />;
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
            {onShare && <button className="story-action" type="button" onClick={onShare}>{SHARE_COPY.share}</button>}
          </div>
        );
    }
  }

  return (
    <section
      className="story-block-slide"
      aria-live="polite"
      data-editing={editing ? '' : undefined}
      onPointerDown={editing ? () => editing.onSelect(null) : undefined}
    >
      {slide.blocks.map((block) => {
        const box = moving?.id === block.id ? moving.box : block;
        const selected = !!editing?.selectedIds.includes(block.id);
        return (
          <div
            key={block.id}
            className={`story-block story-block--${block.kind}`}
            data-selected={selected ? '' : undefined}
            style={{ left: `${box.x}%`, top: `${box.y}%`, width: `${box.w}%`, height: `${box.h}%` }}
            onPointerDown={editing ? (event) => begin(event, block, 'move') : undefined}
            onPointerMove={editing ? move : undefined}
            onPointerUp={editing ? end : undefined}
            onPointerCancel={editing ? end : undefined}
          >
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
