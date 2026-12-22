// Avoid building arrays of every word or line in a large document.
export function wordCount(text: string) {
  const words = /\S+/g
  let total = 0
  while (words.test(text)) total++
  return total
}

export function lineCount(text: string) {
  let total = 1
  for (let i = text.indexOf('\n'); i >= 0; i = text.indexOf('\n', i + 1)) total++
  return total
}
