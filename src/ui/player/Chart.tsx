import { useId } from 'react';
import type { CSSProperties } from 'react';
import { chartSeries } from '../../engine/chart';
import { formatNumber } from '../../engine/copy';
import type { ChartData, ChartType, CustomerStats } from '../../engine/types';
import './chart.css';

interface ChartProps {
  stats: CustomerStats;
  type?: ChartType;
  data?: ChartData;
  active: boolean;
  /** Print the value on each bar, point or (donut) the highlighted share in the centre. */
  showValues?: boolean;
  /** Axis labels or donut legend. */
  showLabels?: boolean;
}

/** Bars and lines grow up from the x-axis; the donut opens as a clockwise sweep. Speed comes from --anim-ms. */
export function Chart({ stats, type = 'bar', data = 'months', active, showValues = false, showLabels = true }: ChartProps) {
  const { labels, values, highlight } = chartSeries(stats, data);
  const maximum = Math.max(1, ...values);
  const unit = data === 'dayparts' ? '%' : '';
  const mask = useId();

  if (type === 'donut') {
    const total = values.reduce((sum, value) => sum + value, 0);
    let offset = 0;
    return (
      <div className="story-chart story-chart--donut" data-active={active} aria-hidden="true">
        <div className="story-chart__ring-wrap">
          <svg className="story-chart__ring" viewBox="0 0 100 100" focusable="false">
            <mask id={mask}>
              <circle className="story-chart__sweep" cx="50" cy="50" r="39" pathLength="100" transform="rotate(-90 50 50)" />
            </mask>
            <circle className="story-chart__ring-track" cx="50" cy="50" r="39" />
            <g transform="rotate(-90 50 50)" mask={`url(#${mask})`}>
              {values.map((value, index) => {
                if (!value || !total) return null;
                const share = value / total * 100;
                const start = offset;
                offset += share;
                return <circle key={index} cx="50" cy="50" r="39" pathLength="100"
                  className="story-chart__segment" data-highlight={index === highlight}
                  strokeDasharray={`${share} ${100 - share}`} strokeDashoffset={-start}
                  style={{ '--segment-opacity': 0.35 + (index % 4) * 0.15 } as CSSProperties} />;
              })}
            </g>
          </svg>
          {showValues && total > 0 && (
            <span className="story-chart__centre">
              <strong>{formatNumber(Math.round(values[highlight] / total * 100), 0)}%</strong>
              <span>{labels[highlight]}</span>
            </span>
          )}
        </div>
        {showLabels && (
          <div className="story-chart__legend" data-dense={values.length > 7}>
            {labels.map((label, index) => (
              <span className="story-chart__legend-item" key={index} data-highlight={index === highlight}>
                <span>{label}</span> <strong>{formatNumber(values[index], 0)}{unit}</strong>
              </span>
            ))}
          </div>
        )}
      </div>
    );
  }

  const points = values.map((value, index) => [(index + 0.5) / values.length * 300, 91 - value / maximum * 82]);
  const pointList = points.map((point) => point.join(',')).join(' ');
  return (
    <div className="story-chart" data-active={active} data-labels={showLabels} aria-hidden="true">
      <div className="story-chart__body">
        {type === 'bar' ? (
          <div className="story-chart__bars">
            {values.map((value, index) => (
              <div className="story-chart__track" key={index}>
                <div className="story-chart__bar" data-highlight={index === highlight} style={{
                  height: `${value / maximum * 100}%`,
                  animationDelay: `calc(var(--anim-delay, 0ms) + ${index * 35}ms)`,
                }}>
                  {showValues && <span className="story-chart__value">{formatNumber(value, 0)}{unit}</span>}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <>
            <svg className="story-chart__plot" viewBox="0 0 300 100" preserveAspectRatio="none" focusable="false">
              <g className="story-chart__grow">
                {type === 'area' && points.length > 0 && (
                  <path className="story-chart__area" d={`M ${points[0][0]},91 L ${pointList} L ${points[points.length - 1][0]},91 Z`} />
                )}
                <polyline className="story-chart__line" points={pointList} vectorEffect="non-scaling-stroke" />
              </g>
            </svg>
            {/* Points and values in HTML so they stay round and readable on the stretched plot. */}
            <div className="story-chart__points">
              {points.map(([x, y], index) => (
                <span key={index} className="story-chart__point" data-highlight={index === highlight}
                  style={{ left: `${x / 3}%`, top: `${y}%` }}>
                  {showValues && <span className="story-chart__value">{formatNumber(values[index], 0)}{unit}</span>}
                </span>
              ))}
            </div>
          </>
        )}
      </div>
      {showLabels && (
        <div className="story-chart__labels">
          {labels.map((label, index) => <span key={index} data-highlight={index === highlight}>{label}</span>)}
        </div>
      )}
    </div>
  );
}
