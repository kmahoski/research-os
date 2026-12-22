import data from './example.json'
import { migrate, validate } from '../io/migration'
export function example() {
  const w = migrate(data, 'Example Workspace', new Map(), true)
  w.project = w.projects[0].id
  w.items[0].status = 'Reading'
  return validate(w, new Map()).data
}
