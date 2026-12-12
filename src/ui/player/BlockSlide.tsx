import { useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { fillTemplate } from '../../engine/copy';
import type { Block, CustomerStats, CustomSlide, Settings, WrapContext } from '../../engine/types';
import { RewardQr } from './Reward';
import { ShareCard } from './ShareCard';
import { AnimatedCount, MonthChart, personaPaths } from './Slide';
import { SHARE_COPY } from '../../engine/copy';

export interface BlockEditing {
  selectedId: string | null;
  onSelect(id: string | null): void;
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
  const drag = useRef<{ id: string; mode: 'move' | 'resize'; x: number; y: number; start: Box; frame: DOMRect; box: Box } | null>(null);

  function begin(event: ReactPointerEvent<HTMLElement>, block: Block, mode: 'move' | 'resize') {
    if (!editing || event.button !== 0) return;
    event.stopPropagation();
    editing.onSelect(block.id);
    const frame = event.currentTarget.closest('.story-block-slide')?.getBoundingClientRect();
    if (!frame) return;
    const start = { x: block.x, y: block.y, w: block.w, h: block.h };
    drag.current = { id: block.id, mode, x: event.clientX, y: event.clientY, start, frame, box: start };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event: ReactPointerEvent<HTMLElement>) {
    const current = drag.current;
    if (!current) return;
    const dx = (event.clientX - current.x) / current.frame.width * 100;
    const dy = (event.clientY - current.y) / current.frame.height * 100;
    const { start } = current;
    current.box = current.mode === 'move'
      ? { ...start, x: round(start.x + dx), y: round(start.y + dy) }
      : { ...start, w: Math.max(4, round(start.w + dx)), h: Math.max(3, round(start.h + dy)) };
    setMoving({ id: current.id, box: current.box });
  }

  function end() {
    const current = drag.current;
    drag.current = null;
    setMoving(null);
    if (current && editing && JSON.stringify(current.box) !== JSON.stringify(current.start)) editing.onCommit(current.id, current.box);
  }

  function content(block: Block): ReactNode {
    const text = fillTemplate(block.text ?? '', vars);
    const style: CSSProperties = {
      fontSize: `${block.size ?? 8}cqw`,
      fontWeight: block.weight ?? 700,
      textAlign: block.align ?? 'left',
      color: block.color || undefined,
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
        const src = block.src || settings.logo;
        return src ? <img className="story-block__image" src={src} alt="" /> : editing && <span className="story-block__placeholder">Logo</span>;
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
        const selected = editing?.selectedId === block.id;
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
            {selected && (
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
