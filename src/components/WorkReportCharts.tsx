import React, { useMemo, useState } from 'react';
import { Task, Department, User } from '../types';
import { BarChart3, PieChart, Activity, Clock, Users, Building } from 'lucide-react';

export interface DonutSegment {
  key: string;
  label: string;
  value: number;
  color: string;
}

interface DonutBreakdownCardProps {
  title: string;
  subtitle?: string;
  segments: DonutSegment[];
  centerPrimary: string;
  centerSecondary: string;
  icon?: React.ReactNode;
}

export const DonutBreakdownCard: React.FC<DonutBreakdownCardProps> = ({
  title,
  subtitle,
  segments,
  centerPrimary,
  centerSecondary,
  icon,
}) => {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const total = useMemo(() => segments.reduce((sum, s) => sum + s.value, 0), [segments]);
  const radius = 58;
  const circumference = 2 * Math.PI * radius;

  const hoveredSeg = hoveredKey ? segments.find((s) => s.key === hoveredKey) || null : null;

  const arcs = useMemo(() => {
    let offsetAcc = 0;
    return segments
      .filter((s) => s.value > 0)
      .map((seg) => {
        const fraction = total > 0 ? seg.value / total : 0;
        const dashLength = fraction * circumference;
        const dashOffset = -offsetAcc;
        offsetAcc += dashLength;
        return {
          ...seg,
          fraction,
          percent: total > 0 ? Math.round(fraction * 100) : 0,
          dashLength,
          dashOffset,
        };
      });
  }, [segments, total, circumference]);

  return (
    <div
      style={{
        background: 'var(--notion-card)',
        border: '1px solid var(--notion-border)',
        borderRadius: '12px',
        padding: '18px 20px',
        boxShadow: 'var(--notion-shadow-sm)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: '14px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {icon || <PieChart size={16} style={{ color: 'var(--notion-blue)' }} />}
          <div>
            <h3 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: 'var(--notion-text)' }}>{title}</h3>
            {subtitle && (
              <div style={{ fontSize: '11.5px', color: 'var(--notion-text-dim)', marginTop: '2px' }}>{subtitle}</div>
            )}
          </div>
        </div>
        <span
          className="notion-tag tag-blue"
          style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px' }}
        >
          {total} Total
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap', justifyContent: 'center' }}>
        {/* Interactive SVG Donut */}
        <div style={{ position: 'relative', width: '154px', height: '154px', flexShrink: 0 }}>
          <svg viewBox="0 0 154 154" style={{ width: '100%', height: '100%', transform: 'rotate(-90deg)' }}>
            <circle
              cx="77"
              cy="77"
              r={radius}
              fill="none"
              stroke="var(--notion-border-subtle)"
              strokeWidth="18"
            />
            {arcs.map((arc) => {
              const isHovered = hoveredKey === arc.key;
              return (
                <circle
                  key={arc.key}
                  cx="77"
                  cy="77"
                  r={radius}
                  fill="none"
                  stroke={arc.color}
                  strokeWidth={isHovered ? 22 : 18}
                  strokeDasharray={`${Math.max(arc.dashLength - 1.5, 0)} ${circumference}`}
                  strokeDashoffset={arc.dashOffset}
                  style={{
                    cursor: 'pointer',
                    transition: 'stroke-width 0.15s ease, opacity 0.15s ease',
                    opacity: hoveredKey && !isHovered ? 0.45 : 1,
                  }}
                  onMouseEnter={() => setHoveredKey(arc.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                />
              );
            })}
          </svg>

          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              pointerEvents: 'none',
              padding: '0 18px',
            }}
          >
            <div
              style={{
                fontSize: '1.35rem',
                fontWeight: 800,
                color: hoveredSeg ? hoveredSeg.color : 'var(--notion-text)',
                lineHeight: 1.1,
              }}
            >
              {hoveredSeg ? hoveredSeg.value : centerPrimary}
            </div>
            <div
              style={{
                fontSize: '10.5px',
                fontWeight: 600,
                color: 'var(--notion-text-dim)',
                marginTop: '3px',
                lineHeight: 1.2,
              }}
            >
              {hoveredSeg
                ? `${hoveredSeg.label} (${total > 0 ? Math.round((hoveredSeg.value / total) * 100) : 0}%)`
                : centerSecondary}
            </div>
          </div>
        </div>

        {/* Interactive Legend */}
        <div style={{ flex: '1 1 180px', display: 'flex', flexDirection: 'column', gap: '7px', minWidth: '170px' }}>
          {segments.map((seg) => {
            const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
            const isHovered = hoveredKey === seg.key;
            return (
              <div
                key={seg.key}
                onMouseEnter={() => setHoveredKey(seg.key)}
                onMouseLeave={() => setHoveredKey(null)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  padding: '5px 8px',
                  borderRadius: '6px',
                  background: isHovered ? 'var(--notion-hover)' : 'transparent',
                  cursor: 'pointer',
                  transition: 'background 0.12s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                  <span
                    style={{
                      width: '10px',
                      height: '10px',
                      borderRadius: '3px',
                      background: seg.color,
                      flexShrink: 0,
                    }}
                  />
                  <span
                    style={{
                      fontSize: '12px',
                      fontWeight: isHovered ? 700 : 500,
                      color: 'var(--notion-text)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {seg.label}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0, fontSize: '12px' }}>
                  <strong style={{ color: 'var(--notion-text)' }}>{seg.value}</strong>
                  <span style={{ color: 'var(--notion-text-dim)', minWidth: '34px', textAlign: 'right' }}>
                    {pct}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export interface BarCompareRow {
  id: string | number;
  label: string;
  badge?: string;
  primaryValue: number;
  secondaryValue?: number;
  hoursValue?: number;
  rateValue?: number;
  onClick?: () => void;
}

interface StackedCompareBarCardProps {
  title: string;
  subtitle?: string;
  rows: BarCompareRow[];
  primaryLabel: string;
  secondaryLabel?: string;
  primaryColor?: string;
  secondaryColor?: string;
  allowHoursToggle?: boolean;
  icon?: React.ReactNode;
  emptyMessage?: string;
}

export const StackedCompareBarCard: React.FC<StackedCompareBarCardProps> = ({
  title,
  subtitle,
  rows,
  primaryLabel,
  secondaryLabel = 'Active / Open',
  primaryColor = '#10b981',
  secondaryColor = '#3b82f6',
  allowHoursToggle = false,
  icon,
  emptyMessage = 'No data available for graph.',
}) => {
  const [metricMode, setMetricMode] = useState<'TICKETS' | 'HOURS' | 'RATE'>('TICKETS');

  const maxTicketTotal = useMemo(
    () => Math.max(1, ...rows.map((r) => r.primaryValue + (r.secondaryValue || 0))),
    [rows]
  );
  const maxHours = useMemo(
    () => Math.max(1, ...rows.map((r) => r.hoursValue || 0)),
    [rows]
  );

  return (
    <div
      style={{
        background: 'var(--notion-card)',
        border: '1px solid var(--notion-border)',
        borderRadius: '12px',
        padding: '18px 20px',
        boxShadow: 'var(--notion-shadow-sm)',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {icon || <BarChart3 size={16} style={{ color: 'var(--notion-blue)' }} />}
          <div>
            <h3 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: 'var(--notion-text)' }}>{title}</h3>
            {subtitle && (
              <div style={{ fontSize: '11.5px', color: 'var(--notion-text-dim)', marginTop: '2px' }}>{subtitle}</div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {metricMode === 'TICKETS' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '11px', color: 'var(--notion-text-muted)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ width: '9px', height: '9px', borderRadius: '2px', background: primaryColor }} />
                {primaryLabel}
              </span>
              {secondaryLabel && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ width: '9px', height: '9px', borderRadius: '2px', background: secondaryColor }} />
                  {secondaryLabel}
                </span>
              )}
            </div>
          )}

          {allowHoursToggle && (
            <div
              style={{
                display: 'inline-flex',
                background: 'var(--notion-hover)',
                padding: '2px',
                borderRadius: '7px',
                border: '1px solid var(--notion-border-subtle)',
              }}
            >
              {(['TICKETS', 'HOURS', 'RATE'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMetricMode(m)}
                  style={{
                    border: 'none',
                    cursor: 'pointer',
                    padding: '3px 8px',
                    fontSize: '11px',
                    borderRadius: '5px',
                    fontWeight: metricMode === m ? 700 : 500,
                    background: metricMode === m ? 'var(--notion-card)' : 'transparent',
                    color: metricMode === m ? 'var(--notion-text)' : 'var(--notion-text-dim)',
                  }}
                >
                  {m === 'TICKETS' ? 'Tickets' : m === 'HOURS' ? 'Hours' : 'Rate %'}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {rows.length === 0 ? (
        <div style={{ padding: '24px', textAlign: 'center', color: 'var(--notion-text-dim)', fontSize: '12.5px' }}>
          {emptyMessage}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '360px', overflowY: 'auto', paddingRight: '2px' }}>
          {rows.map((row) => {
            const totalTickets = row.primaryValue + (row.secondaryValue || 0);
            const pWidth = metricMode === 'TICKETS'
              ? (row.primaryValue / maxTicketTotal) * 100
              : metricMode === 'HOURS'
              ? ((row.hoursValue || 0) / maxHours) * 100
              : Math.min(100, row.rateValue ?? (totalTickets > 0 ? Math.round((row.primaryValue / totalTickets) * 100) : 0));
            const sWidth = metricMode === 'TICKETS' ? ((row.secondaryValue || 0) / maxTicketTotal) * 100 : 0;

            return (
              <div
                key={row.id}
                onClick={row.onClick}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                  padding: '6px 8px',
                  borderRadius: '8px',
                  cursor: row.onClick ? 'pointer' : 'default',
                  background: 'var(--notion-item-bg)',
                  border: '1px solid var(--notion-border-subtle)',
                  transition: 'border-color 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  if (row.onClick) e.currentTarget.style.borderColor = 'var(--notion-blue)';
                }}
                onMouseLeave={(e) => {
                  if (row.onClick) e.currentTarget.style.borderColor = 'var(--notion-border-subtle)';
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', fontSize: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                    <span
                      style={{
                        fontWeight: 600,
                        color: 'var(--notion-text)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {row.label}
                    </span>
                    {row.badge && (
                      <span className="notion-tag" style={{ fontSize: '10px', padding: '0 5px' }}>
                        {row.badge}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--notion-text)', flexShrink: 0 }}>
                    {metricMode === 'TICKETS' && (
                      <span>
                        <span style={{ color: primaryColor }}>{row.primaryValue}</span>
                        {secondaryLabel ? (
                          <span style={{ color: 'var(--notion-text-dim)', fontWeight: 500 }}>
                            {' '}+ {row.secondaryValue || 0} = {totalTickets}
                          </span>
                        ) : null}
                      </span>
                    )}
                    {metricMode === 'HOURS' && (
                      <span style={{ color: '#8b5cf6' }}>{(row.hoursValue || 0).toFixed(1)} hrs</span>
                    )}
                    {metricMode === 'RATE' && (
                      <span style={{ color: '#10b981' }}>
                        {row.rateValue ?? (totalTickets > 0 ? Math.round((row.primaryValue / totalTickets) * 100) : 0)}%
                      </span>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    height: '10px',
                    borderRadius: '5px',
                    background: 'rgba(148, 163, 184, 0.16)',
                    overflow: 'hidden',
                    display: 'flex',
                  }}
                >
                  <div
                    style={{
                      width: `${Math.max(pWidth, metricMode === 'TICKETS' && row.primaryValue > 0 ? 3 : metricMode === 'HOURS' && (row.hoursValue || 0) > 0 ? 3 : 0)}%`,
                      height: '100%',
                      background: metricMode === 'HOURS' ? '#8b5cf6' : primaryColor,
                      transition: 'width 0.35s ease',
                    }}
                    title={metricMode === 'HOURS' ? `${(row.hoursValue || 0).toFixed(1)} hrs` : `${primaryLabel}: ${row.primaryValue}`}
                  />
                  {metricMode === 'TICKETS' && sWidth > 0 && (
                    <div
                      style={{
                        width: `${Math.max(sWidth, 3)}%`,
                        height: '100%',
                        background: secondaryColor,
                        transition: 'width 0.35s ease',
                      }}
                      title={`${secondaryLabel}: ${row.secondaryValue || 0}`}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface TimelineDayPoint {
  dateKey: string;
  label: string;
  created: number;
  closed: number;
}

interface TimelineTrendChartCardProps {
  title: string;
  subtitle?: string;
  tasks: Task[];
  daysWindow?: 7 | 14 | 30;
}

export const TimelineTrendChartCard: React.FC<TimelineTrendChartCardProps> = ({
  title,
  subtitle,
  tasks,
  daysWindow = 14,
}) => {
  const [windowDays, setWindowDays] = useState<7 | 14 | 30>(daysWindow);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const series: TimelineDayPoint[] = useMemo(() => {
    const points: TimelineDayPoint[] = [];
    const now = new Date();
    const map = new Map<string, TimelineDayPoint>();

    for (let i = windowDays - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const key = `${y}-${m}-${day}`;
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const pt = { dateKey: key, label, created: 0, closed: 0 };
      points.push(pt);
      map.set(key, pt);
    }

    tasks.forEach((t) => {
      if (t.created_at) {
        const cKey = t.created_at.slice(0, 10);
        const pt = map.get(cKey);
        if (pt) pt.created += 1;
      }
      if (t.status === 'CLOSED') {
        const doneDate = (t.closed_at || t.updated_at || '').slice(0, 10);
        const pt = map.get(doneDate);
        if (pt) pt.closed += 1;
      }
    });

    return points;
  }, [tasks, windowDays]);

  const maxVal = useMemo(
    () => Math.max(1, ...series.map((p) => Math.max(p.created, p.closed))),
    [series]
  );

  const totalCreatedWindow = series.reduce((s, p) => s + p.created, 0);
  const totalClosedWindow = series.reduce((s, p) => s + p.closed, 0);

  return (
    <div
      style={{
        background: 'var(--notion-card)',
        border: '1px solid var(--notion-border)',
        borderRadius: '12px',
        padding: '18px 20px',
        boxShadow: 'var(--notion-shadow-sm)',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Activity size={16} style={{ color: '#6366f1' }} />
          <div>
            <h3 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: 'var(--notion-text)' }}>{title}</h3>
            {subtitle && (
              <div style={{ fontSize: '11.5px', color: 'var(--notion-text-dim)', marginTop: '2px' }}>{subtitle}</div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '11px', color: 'var(--notion-text-muted)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '9px', height: '9px', borderRadius: '2px', background: '#6366f1' }} />
              Created ({totalCreatedWindow})
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '9px', height: '9px', borderRadius: '2px', background: '#10b981' }} />
              Closed ({totalClosedWindow})
            </span>
          </div>

          <div
            style={{
              display: 'inline-flex',
              background: 'var(--notion-hover)',
              padding: '2px',
              borderRadius: '7px',
              border: '1px solid var(--notion-border-subtle)',
            }}
          >
            {([7, 14, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setWindowDays(days)}
                style={{
                  border: 'none',
                  cursor: 'pointer',
                  padding: '3px 8px',
                  fontSize: '11px',
                  borderRadius: '5px',
                  fontWeight: windowDays === days ? 700 : 500,
                  background: windowDays === days ? 'var(--notion-card)' : 'transparent',
                  color: windowDays === days ? 'var(--notion-text)' : 'var(--notion-text-dim)',
                }}
              >
                {days}D
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Hover detail chip */}
      <div style={{ minHeight: '20px', fontSize: '11.5px', color: 'var(--notion-text-muted)' }}>
        {hoveredIdx !== null && series[hoveredIdx] ? (
          <span>
            <strong style={{ color: 'var(--notion-text)' }}>{series[hoveredIdx].label}</strong>: {series[hoveredIdx].created} created •{' '}
            <strong style={{ color: '#10b981' }}>{series[hoveredIdx].closed} closed &amp; verified</strong>
          </span>
        ) : (
          <span>Hover any day column to inspect daily task inflow vs closure counts.</span>
        )}
      </div>

      {/* Grouped Vertical Bars */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${series.length}, minmax(0, 1fr))`,
          gap: windowDays === 30 ? '3px' : '6px',
          alignItems: 'end',
          height: '148px',
          paddingTop: '10px',
          borderBottom: '1px solid var(--notion-border)',
        }}
      >
        {series.map((pt, idx) => {
          const createdH = pt.created > 0 ? Math.max(8, (pt.created / maxVal) * 118) : 2;
          const closedH = pt.closed > 0 ? Math.max(8, (pt.closed / maxVal) * 118) : 2;
          const isHov = hoveredIdx === idx;
          return (
            <div
              key={pt.dateKey}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'flex-end',
                height: '100%',
                background: isHov ? 'var(--notion-hover)' : 'transparent',
                borderRadius: '4px 4px 0 0',
                cursor: 'pointer',
                padding: '0 1px',
              }}
              title={`${pt.label}: ${pt.created} created, ${pt.closed} closed`}
            >
              <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: '2px', width: '100%', flex: 1 }}>
                <div
                  style={{
                    width: '42%',
                    maxWidth: '14px',
                    height: `${createdH}px`,
                    background: pt.created > 0 ? '#6366f1' : 'rgba(148,163,184,0.2)',
                    borderRadius: '3px 3px 0 0',
                    transition: 'height 0.25s ease',
                  }}
                />
                <div
                  style={{
                    width: '42%',
                    maxWidth: '14px',
                    height: `${closedH}px`,
                    background: pt.closed > 0 ? '#10b981' : 'rgba(148,163,184,0.2)',
                    borderRadius: '3px 3px 0 0',
                    transition: 'height 0.25s ease',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* X-axis labels */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${series.length}, minmax(0, 1fr))`,
          gap: windowDays === 30 ? '3px' : '6px',
          fontSize: '10px',
          color: 'var(--notion-text-dim)',
          textAlign: 'center',
          marginTop: '-8px',
        }}
      >
        {series.map((pt, idx) => {
          const showLabel =
            windowDays === 7 ||
            idx === 0 ||
            idx === series.length - 1 ||
            (windowDays === 14 && idx % 3 === 0) ||
            (windowDays === 30 && idx % 6 === 0);
          return (
            <div key={pt.dateKey} style={{ overflow: 'hidden', whiteSpace: 'nowrap' }}>
              {showLabel ? pt.label : ''}
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface WorkReportsGraphSectionProps {
  scopeLabel: string;
  tasks: Task[];
  departments?: Department[];
  staffRows?: Array<{
    user: User;
    completedCount: number;
    activeTasks: Task[];
    totalHours: number;
    completionRate: number;
  }>;
  calcHours: (t: Task) => number;
  onSelectDepartment?: (dept: Department) => void;
  isDepartmentInTask?: (t: Task, dept: Department) => boolean;
}

export const WorkReportsGraphSection: React.FC<WorkReportsGraphSectionProps> = ({
  scopeLabel,
  tasks,
  departments,
  staffRows,
  calcHours,
  onSelectDepartment,
  isDepartmentInTask,
}) => {
  const statusSegments: DonutSegment[] = useMemo(() => {
    const todo = tasks.filter((t) => t.status === 'TODO').length;
    const inProg = tasks.filter((t) => t.status === 'IN_PROGRESS').length;
    const pendingGm = tasks.filter((t) => t.status === 'PENDING_GM_APPROVAL').length;
    const changes = tasks.filter((t) => t.status === 'CHANGES_REQUESTED').length;
    const closed = tasks.filter((t) => t.status === 'CLOSED').length;
    return [
      { key: 'CLOSED', label: 'Closed & Verified', value: closed, color: '#10b981' },
      { key: 'IN_PROGRESS', label: 'In Progress', value: inProg, color: '#3b82f6' },
      { key: 'PENDING_GM_APPROVAL', label: 'Pending GM Review', value: pendingGm, color: '#f59e0b' },
      { key: 'CHANGES_REQUESTED', label: 'Changes Requested', value: changes, color: '#ef4444' },
      { key: 'TODO', label: 'To Do / Pending', value: todo, color: '#94a3b8' },
    ];
  }, [tasks]);

  const prioritySegments: DonutSegment[] = useMemo(() => {
    return [
      { key: 'URGENT', label: 'Urgent', value: tasks.filter((t) => t.priority === 'URGENT').length, color: '#ef4444' },
      { key: 'HIGH', label: 'High', value: tasks.filter((t) => t.priority === 'HIGH').length, color: '#f97316' },
      { key: 'MEDIUM', label: 'Medium', value: tasks.filter((t) => t.priority === 'MEDIUM').length, color: '#3b82f6' },
      { key: 'LOW', label: 'Low', value: tasks.filter((t) => t.priority === 'LOW').length, color: '#94a3b8' },
    ];
  }, [tasks]);

  const closedCount = tasks.filter((t) => t.status === 'CLOSED').length;
  const velocityPct = tasks.length > 0 ? Math.round((closedCount / tasks.length) * 100) : 0;
  const urgentHighCount = tasks.filter((t) => t.priority === 'URGENT' || t.priority === 'HIGH').length;

  const deptCompareRows: BarCompareRow[] = useMemo(() => {
    if (!departments || departments.length === 0) return [];
    return departments
      .map((dept) => {
        const dt = tasks.filter((t) =>
          isDepartmentInTask ? isDepartmentInTask(t, dept) : t.department === dept.id
        );
        const closed = dt.filter((t) => t.status === 'CLOSED').length;
        const active = dt.length - closed;
        const hrs = dt.reduce((sum, t) => sum + calcHours(t), 0);
        const rate = dt.length > 0 ? Math.round((closed / dt.length) * 100) : 0;
        return {
          id: dept.id,
          label: dept.name,
          badge: dept.code,
          primaryValue: closed,
          secondaryValue: active,
          hoursValue: Math.round(hrs * 10) / 10,
          rateValue: rate,
          onClick: onSelectDepartment ? () => onSelectDepartment(dept) : undefined,
        };
      })
      .sort((a, b) => b.primaryValue + (b.secondaryValue || 0) - (a.primaryValue + (a.secondaryValue || 0)));
  }, [departments, tasks, calcHours, onSelectDepartment, isDepartmentInTask]);

  const staffCompareRows: BarCompareRow[] = useMemo(() => {
    if (!staffRows) return [];
    return staffRows.map((item) => ({
      id: item.user.id,
      label: item.user.full_name || item.user.username,
      badge: item.user.role === 'DEPT_MANAGER' ? 'Manager' : undefined,
      primaryValue: item.completedCount,
      secondaryValue: item.activeTasks.length,
      hoursValue: item.totalHours,
      rateValue: item.completionRate,
    }));
  }, [staffRows]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '24px' }}>
      {/* Top 2 Donut Graphs: Status & Priority */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
        <DonutBreakdownCard
          title={`${scopeLabel} — Task Status Graph`}
          subtitle="Live distribution across workflow stages"
          segments={statusSegments}
          centerPrimary={`${velocityPct}%`}
          centerSecondary="Closed Rate"
          icon={<PieChart size={16} style={{ color: '#10b981' }} />}
        />

        <DonutBreakdownCard
          title={`${scopeLabel} — Priority Breakdown Graph`}
          subtitle="Urgency and execution risk mix"
          segments={prioritySegments}
          centerPrimary={`${urgentHighCount}`}
          centerSecondary="Urgent / High"
          icon={<Clock size={16} style={{ color: '#f97316' }} />}
        />
      </div>

      {/* Bottom 2 Bar/Trend Graphs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '16px' }}>
        {staffRows ? (
          <StackedCompareBarCard
            title="Staff Deliverables & Working Hours Graph"
            subtitle="Compare completed vs active tickets, logged hours & completion %"
            rows={staffCompareRows}
            primaryLabel="Completed"
            secondaryLabel="Active / Review"
            primaryColor="#10b981"
            secondaryColor="#3b82f6"
            allowHoursToggle
            icon={<Users size={16} style={{ color: '#8b5cf6' }} />}
            emptyMessage="No staff deliverables logged in this department."
          />
        ) : (
          <StackedCompareBarCard
            title="Department Performance Comparison Graph"
            subtitle="Click any department bar to inspect staff & hours breakdown"
            rows={deptCompareRows}
            primaryLabel="Closed"
            secondaryLabel="Active"
            primaryColor="#10b981"
            secondaryColor="#3b82f6"
            allowHoursToggle
            icon={<Building size={16} style={{ color: 'var(--notion-blue)' }} />}
            emptyMessage="No departments found."
          />
        )}

        <TimelineTrendChartCard
          title={`${scopeLabel} — Created vs Closed Activity Graph`}
          subtitle="Daily deliverable execution & verification trend"
          tasks={tasks}
        />
      </div>
    </div>
  );
};
