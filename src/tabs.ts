export function nextTab<T extends string>(ids: readonly T[], current: T, key: string): T | undefined {
  if (ids.length === 0) return undefined
  const found = ids.indexOf(current)
  const start = found === -1 ? 0 : found
  switch (key) {
    case "ArrowRight":
      return ids[(start + 1) % ids.length]
    case "ArrowLeft":
      return ids[(start - 1 + ids.length) % ids.length]
    case "Home":
      return ids[0]
    case "End":
      return ids[ids.length - 1]
    default:
      return undefined
  }
}
