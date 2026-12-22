// Counts are presented consistently in the browser's local number format.
const number = new Intl.NumberFormat()

export function countLabel(value: number, unit: string, plural = unit + 's') {
  return number.format(value) + ' ' + (value === 1 ? unit : plural)
}
