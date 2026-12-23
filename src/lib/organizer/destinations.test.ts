import { describe, expect, it } from 'vitest'
import type { SwipeAction } from '@/lib/tauri-bindings'
import { clip } from '@/test/organizer-fixtures'
import { DEFAULT_ORGANIZER_CONFIG } from './config'
import { folderName, tallyDestinations, toneStyle } from './destinations'
import { formatSize, formatTime } from './format'

const { swipe } = DEFAULT_ORGANIZER_CONFIG

const entry = (id: string, action: SwipeAction, size: number) => ({
  clip: clip(id, size),
  action,
  originalPath: `/card/${id}.mp4`,
  currentPath: `/sorted/${id}.mp4`,
  removedIndex: 0,
})

describe('destinations', () => {
  it('names folders from Unix and Windows paths', () => {
    expect(folderName('/Volumes/CARD/104_PIER/')).toBe('104_PIER')
    expect(folderName('D:\\Footage\\Day 2')).toBe('Day 2')
  })

  it('counts clips and bytes per destination', () => {
    const aRoll: SwipeAction = { type: 'Move', target: 'A-Roll' }
    const tallies = tallyDestinations([
      entry('a', aRoll, 10),
      entry('b', { type: 'Delete' }, 5),
      entry('c', { ...aRoll }, 20),
    ])
    expect(tallies.map(t => [t.key, t.count, t.bytes, t.lastPath])).toEqual([
      ['Move:A-Roll', 2, 30, '/sorted/c.mp4'],
      ['Delete', 1, 5, '/sorted/b.mp4'],
    ])
  })

  it('gives a folder the colour of its key, and Trash always red', () => {
    const tone = (action: SwipeAction) => toneStyle(action, swipe)
    expect(tone(swipe.right)).toEqual({ '--tone': 'var(--tone-right)' })
    expect(tone(swipe.down)).toEqual({ '--tone': 'var(--tone-trash)' })
    expect(tone({ type: 'Move', target: 'Old folder' })).toEqual({
      '--tone': 'var(--tone-other)',
    })
  })
})

describe('format', () => {
  it('formats sizes past 4 GB in the reader’s language', () => {
    expect(formatSize(5.4e9, 'en')).toBe('5.4 GB')
    expect(formatSize(812e6, 'en')).toBe('812 MB')
    expect(formatSize(999.9e6, 'en')).toBe('1 GB')
    expect(formatSize(5.4e9, 'fr')).toMatch(/^5,4\sGo$/)
  })

  it('formats clip time', () => {
    expect(formatTime(7.9)).toBe('0:07')
    expect(formatTime(3725)).toBe('1:02:05')
    expect(formatTime(NaN)).toBe('0:00')
  })
})
