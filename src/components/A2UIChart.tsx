/**
 * A2UIChart
 * Line and bar charts in plain SVG, so the package needs no chart library
 */

import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { formatTick, niceTicks, toNumber } from '../lib/chart-scale'
import { formatValue, readField, toRows } from '../lib/data'
import type { DataRow } from '../lib/data'

export interface A2UIChartProps {
  kind?: string | undefined
  /** Agent-supplied, so checked before use */
  data: unknown
  series: unknown
  x?: string | undefined
  title?: string | undefined
  goal?: unknown
  emptyText?: string | undefined
}

interface Series {
  key: string
  label: string
  color: string
  values: Array<number | null>
}

const HEIGHT = 260
const DEFAULT_WIDTH = 640
const MIN_WIDTH = 240
const MARGIN = { top: 20, right: 16, bottom: 28 }
const MAX_X_LABELS = 12
/** Rough width of a 12px character, to space labels without measuring text */
const CHARACTER = 7

const COLORS = ['#2563eb', '#c2410c', '#15803d', '#9333ea']
/** Series also differ by dash or fill, so color is never the only signal */
const DASHES = [undefined, '7 4', '2 4', '10 4 2 4']
const PATTERNS = [undefined, 'M0 8 L8 0', 'M0 4 H8', 'M4 0 V8']

const pick = <T,>(options: T[], index: number): T => options[index % options.length]!

const visuallyHidden: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
}

function readSeries(raw: unknown, points: DataRow[]): Series[] {
  return toRows(raw).map((entry, index) => {
    const key = formatValue(entry['key'])
    return {
      key,
      label: formatValue(entry['label']) || key,
      color: formatValue(entry['color']) || pick(COLORS, index),
      values: points.map((point) => toNumber(readField(point, key))),
    }
  })
}

/** Follows the width of the chart, so text stays readable on narrow screens */
function useWidth() {
  const ref = useRef<HTMLElement>(null)
  const [width, setWidth] = useState(DEFAULT_WIDTH)

  useEffect(() => {
    const element = ref.current
    if (!element || typeof ResizeObserver === 'undefined') return undefined

    const observer = new ResizeObserver(() => {
      setWidth(Math.max(element.clientWidth || DEFAULT_WIDTH, MIN_WIDTH))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return { ref, width }
}

export function A2UIChart({
  kind,
  data,
  series: rawSeries,
  x = 'x',
  title,
  goal: rawGoal,
  emptyText = 'No data',
}: A2UIChartProps) {
  const { ref, width } = useWidth()
  const patternId = `a2ui-chart-${useId().replace(/[^\w-]/g, '')}`

  const points = toRows(data)
  const series = readSeries(rawSeries, points)
  const values = series.flatMap((s) => s.values).filter((value) => value !== null)
  const name = title || 'Chart'

  const caption = title && (
    <figcaption className="text-sm font-medium" style={{ marginBottom: 8 }}>
      {title}
    </figcaption>
  )

  if (values.length === 0) {
    return (
      <figure ref={ref} className="a2ui-chart" style={{ margin: 0 }}>
        {caption}
        <p className="text-sm text-muted-foreground">{emptyText}</p>
      </figure>
    )
  }

  const isBar = kind === 'bar'
  const goal = toNumber(rawGoal)
  const ticks = niceTicks(goal === null ? values : [...values, goal], isBar)
  const low = ticks[0]!
  const high = ticks[ticks.length - 1]!

  const left = 12 + CHARACTER * Math.max(...ticks.map((tick) => formatTick(tick).length))
  const right = width - MARGIN.right
  const bottom = HEIGHT - MARGIN.bottom
  const slot = (right - left) / points.length

  const yFor = (value: number) => bottom - ((value - low) / (high - low)) * (bottom - MARGIN.top)
  const xFor = (index: number) => left + slot * (index + 0.5)

  const labels = points.map((point) => formatValue(readField(point, x)))
  const longest = Math.max(...labels.map((label) => label.length))
  const room = Math.floor((right - left) / (longest * CHARACTER + 12))
  const every = Math.ceil(points.length / Math.min(Math.max(room, 1), MAX_X_LABELS))

  const barWidth = Math.min((slot * 0.7) / series.length, 48)
  const describe = (s: Series, index: number) =>
    `${labels[index]}, ${s.label}: ${formatValue(s.values[index])}`

  const linePath = (s: Series) => {
    let gap = true
    return s.values
      .map((value, index) => {
        if (value === null) {
          gap = true
          return ''
        }
        const command = gap ? 'M' : 'L'
        gap = false
        return `${command}${xFor(index)} ${yFor(value)}`
      })
      .join(' ')
  }

  const fillFor = (s: Series, index: number) =>
    pick(PATTERNS, index) ? `url(#${patternId}-${index})` : s.color

  return (
    <figure ref={ref} className="a2ui-chart" style={{ margin: 0, position: 'relative' }}>
      {caption}
      <svg
        role="img"
        aria-label={name}
        viewBox={`0 0 ${width} ${HEIGHT}`}
        style={{ display: 'block', width: '100%', height: 'auto', fontSize: 12 }}
        fill="currentColor"
      >
        <defs>
          {isBar &&
            series.map((s, index) => (
              <pattern
                key={index}
                id={`${patternId}-${index}`}
                width="8"
                height="8"
                patternUnits="userSpaceOnUse"
              >
                <rect width="8" height="8" fill={s.color} fillOpacity="0.25" />
                <path d={pick(PATTERNS, index) ?? ''} stroke={s.color} strokeWidth="2" />
              </pattern>
            ))}
        </defs>

        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={left}
              x2={right}
              y1={yFor(tick)}
              y2={yFor(tick)}
              stroke="currentColor"
              strokeOpacity={tick === 0 && isBar ? 0.5 : 0.15}
            />
            <text x={left - 8} y={yFor(tick)} textAnchor="end" dominantBaseline="middle">
              {formatTick(tick)}
            </text>
          </g>
        ))}

        {labels.map((label, index) =>
          index % every === 0 ? (
            <text
              key={index}
              data-chart="x-label"
              x={xFor(index)}
              y={HEIGHT - 8}
              textAnchor="middle"
            >
              {label}
            </text>
          ) : null
        )}

        {series.map((s, seriesIndex) => (
          <g key={seriesIndex}>
            {!isBar && (
              <path
                data-chart="line"
                d={linePath(s)}
                fill="none"
                stroke={s.color}
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeDasharray={pick(DASHES, seriesIndex)}
              />
            )}
            {s.values.map((value, index) => {
              if (value === null) return null
              if (!isBar) {
                return (
                  <circle
                    key={index}
                    data-chart="point"
                    cx={xFor(index)}
                    cy={yFor(value)}
                    r={points.length > 40 ? 1.5 : 3.5}
                    fill={s.color}
                  >
                    <title>{describe(s, index)}</title>
                  </circle>
                )
              }
              return (
                <rect
                  key={index}
                  data-chart="bar"
                  x={xFor(index) + barWidth * (seriesIndex - series.length / 2)}
                  y={yFor(Math.max(value, 0))}
                  width={barWidth}
                  height={Math.abs(yFor(value) - yFor(0))}
                  fill={fillFor(s, seriesIndex)}
                  stroke={s.color}
                >
                  <title>{describe(s, index)}</title>
                </rect>
              )
            })}
          </g>
        ))}

        {goal !== null && (
          <g>
            <line
              data-chart="goal"
              x1={left}
              x2={right}
              y1={yFor(goal)}
              y2={yFor(goal)}
              stroke="currentColor"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <text x={right} y={yFor(goal) - 6} textAnchor="end" fontWeight="600">
              {`Goal ${formatValue(goal)}`}
            </text>
          </g>
        )}
      </svg>

      {series.length > 1 && (
        <div
          data-chart="legend"
          className="text-sm"
          style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 16px', marginTop: 8 }}
        >
          {series.map((s, index) => (
            <span key={index} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <svg aria-hidden="true" width="24" height="12">
                {isBar ? (
                  <rect x="6" width="12" height="12" fill={fillFor(s, index)} stroke={s.color} />
                ) : (
                  <line
                    x2="24"
                    y1="6"
                    y2="6"
                    stroke={s.color}
                    strokeWidth="2.5"
                    strokeDasharray={pick(DASHES, index)}
                  />
                )}
              </svg>
              {s.label}
            </span>
          ))}
        </div>
      )}

      {/* The same values for screen readers */}
      <div style={visuallyHidden}>
        <table>
          <caption>{name}</caption>
          <thead>
            <tr>
              <th scope="col">{x}</th>
              {series.map((s, index) => (
                <th key={index} scope="col">
                  {s.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {points.map((point, index) => (
              <tr key={index}>
                <th scope="row">{labels[index]}</th>
                {series.map((s, seriesIndex) => (
                  <td key={seriesIndex}>{formatValue(readField(point, s.key))}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  )
}
