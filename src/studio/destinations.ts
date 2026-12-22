import {
  House,
  Books,
  Files,
  NotePencil,
  Quotes,
  Cube,
  Flask,
  Graph,
  Sparkle,
  Folders,
  type Icon,
} from '@phosphor-icons/react'
import type { routes } from './context'

export const destinationIcons: Record<(typeof routes)[number], Icon> = {
  Home: House,
  Library: Books,
  Documents: Files,
  Notes: NotePencil,
  References: Quotes,
  'Research Assets': Cube,
  Experiments: Flask,
  'Knowledge Graph': Graph,
  'AI Assistant': Sparkle,
  Projects: Folders,
}
