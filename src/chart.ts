export type DonutSegment<K extends string> = {
  key: K
  value: number
  share: number
  start: number
  end: number
}

export function shares(values: ReadonlyArray<number>): number[] {
  const total = values.reduce((sum, value) => sum + value, 0)
  return values.map((value) => (total === 0 ? 0 : value / total))
}

export function donutSegments<K extends string>(items: ReadonlyArray<{ key: K; value: number }>): DonutSegment<K>[] {
  const positive = items.filter((item) => item.value > 0)
  const total = positive.reduce((sum, item) => sum + item.value, 0)
  let cursor = 0
  return positive.map((item, index) => {
    const share = item.value / total
    const start = cursor
    const end = index === positive.length - 1 ? 1 : start + share
    cursor = end
    return { key: item.key, value: item.value, share, start, end }
  })
}
