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
}

export function Chart({ stats, type = 'bar', data = 'months', active }: ChartProps) {
  const { labels, values, highlight } = chartSeries(stats, data);
  const maximum = Math.max(1, ...values);

  if (type === 'donut') {
    const total = values.reduce((sum, value) => sum + value, 0);
    let offset = 0;
    return (
      <div className="story-chart story-chart--donut" data-active={active} aria-hidden="true">
        <svg className="story-chart__ring" viewBox="0 0 100 100" focusable="false">
          <circle className="story-chart__ring-track" cx="50" cy="50" r="39" />
          <g transform="rotate(-90 50 50)">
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
        <div className="story-chart__legend" data-dense={values.length > 7}>
          {labels.map((label, index) => (
            <span className="story-chart__legend-item" key={index} data-highlight={index === highlight}>
              <span>{label}</span> <strong>{formatNumber(values[index], 0)}{data === 'dayparts' && '%'}</strong>
            </span>
          ))}
        </div>
      </div>
    );
  }

  const points = values.map((value, index) => [(index + 0.5) / values.length * 300, 91 - value / maximum * 82]);
  const pointList = points.map((point) => point.join(',')).join(' ');
  return (
    <div className="story-chart" data-active={active} aria-hidden="true">
      {type === 'bar' ? (
        <div className="story-chart__bars">
          {values.map((value, index) => (
            <div className="story-chart__track" key={index}>
              <div className="story-chart__bar" data-highlight={index === highlight} style={{
                height: `${value / maximum * 100}%`,
                animationDelay: `${index * 35}ms`,
              }} />
            </div>
          ))}
        </div>
      ) : (
        <svg className="story-chart__plot" viewBox="0 0 300 100" preserveAspectRatio="none" focusable="false">
          {type === 'area' && points.length > 0 && (
            <path className="story-chart__area" d={`M ${points[0][0]},91 L ${pointList} L ${points[points.length - 1][0]},91 Z`} />
          )}
          <polyline className="story-chart__line" points={pointList} pathLength="1" />
          <g className="story-chart__dots">
            {points.map(([x, y], index) => (
              <circle key={index} cx={x} cy={y} r={index === highlight ? 4.5 : 2.8}
                className="story-chart__point" data-highlight={index === highlight} />
            ))}
          </g>
        </svg>
      )}
      <div className="story-chart__labels">
        {labels.map((label, index) => <span key={index} data-highlight={index === highlight}>{label}</span>)}
      </div>
    </div>
  );
}
