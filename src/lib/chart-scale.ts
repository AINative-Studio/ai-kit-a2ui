/** Number handling for charts. */

/** A finite number, or null. Accepts numeric text, since agents often send it. */
export function toNumber(value: unknown): number | null {
  if (typeof value !== 'number' && (typeof value !== 'string' || value.trim() === '')) return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

/** Rounded axis ticks that cover every value. The first and last are the axis limits. */
export function niceTicks(values: number[], fromZero: boolean): number[] {
  let min = Math.min(...values)
  let max = Math.max(...values)
  if (fromZero) {
    min = Math.min(min, 0)
    max = Math.max(max, 0)
  }
  if (min === max) {
    const pad = Math.abs(min) * 0.1 || 1
    min -= fromZero ? 0 : pad
    max += pad
  }

  const rough = (max - min) / 4
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const step = magnitude * ([1, 2, 5].find((size) => size * magnitude >= rough) ?? 10)

  const first = Math.floor(min / step)
  const last = Math.ceil(max / step)
  // toPrecision drops floating point noise such as 0.30000000000000004
  return Array.from({ length: last - first + 1 }, (_, i) =>
    Number(((first + i) * step).toPrecision(12))
  )
}

const tickFormat = new Intl.NumberFormat(undefined, {
  notation: 'compact',
  maximumSignificantDigits: 4,
})

export const formatTick = (value: number): string => tickFormat.format(value)
