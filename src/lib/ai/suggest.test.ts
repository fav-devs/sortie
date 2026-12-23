import { describe, expect, it } from 'vitest'
import { DEFAULT_ORGANIZER_CONFIG } from '@/lib/organizer/config'
import { insight } from '@/test/organizer-fixtures'
import { takesOf } from './similar'
import { learnedExamples, suggestDestination } from './suggest'

const { swipe } = DEFAULT_ORGANIZER_CONFIG
const sorted = (key: string, vector: number[], destination: string) =>
  insight(key, vector, { destination })
const blurry = { flaws: [{ id: 'blurry', confidence: 0.95 }] }

const examples = [
  sorted('1', [1, 0, 0.1], 'Move:A-Roll'),
  sorted('2', [1, 0.1, 0], 'Move:A-Roll'),
  sorted('3', [0, 1, 0.1], 'Move:B-Roll'),
  sorted('4', [0.1, 1, 0], 'Move:B-Roll'),
]

describe('suggestDestination', () => {
  it('follows where similar clips went', () => {
    expect(
      suggestDestination(insight('x', [1, 0, 0]), examples, swipe)
    ).toEqual(
      expect.objectContaining({
        direction: 'right',
        reason: { type: 'learned', count: 2 },
      })
    )
  })

  it('stays quiet about clips unlike anything sorted so far', () => {
    expect(
      suggestDestination(insight('x', [0, 0, 1]), examples, swipe)
    ).toBeNull()
  })

  it('stays quiet when similar clips went to different places', () => {
    const split = [
      ...examples,
      sorted('5', [1, 0, 0.1], 'Move:B-Roll'),
      sorted('6', [1, 0.1, 0], 'Move:B-Roll'),
    ]
    expect(suggestDestination(insight('x', [1, 0, 0]), split, swipe)).toBeNull()
  })

  it('needs decisions for more than one destination', () => {
    const same = examples.map(e => ({ ...e, destination: 'Move:A-Roll' }))
    expect(suggestDestination(insight('x', [1, 0, 0]), same, swipe)).toBeNull()
  })

  it('ignores folders that no arrow key leads to any more', () => {
    const old = examples.map(e => ({ ...e, destination: `${e.destination}2` }))
    expect(suggestDestination(insight('x', [1, 0, 0]), old, swipe)).toBeNull()
  })

  it('never learns from the clip itself or another model version', () => {
    const clip = insight('1', [1, 0, 0.1])
    const others = examples.map(e => ({ ...e, model: 'eye@old' }))
    expect(suggestDestination(clip, others, swipe)).toBeNull()
  })

  it('points blurry clips at the trash', () => {
    expect(
      suggestDestination(insight('x', [1, 0, 0], blurry), [], swipe)
    ).toMatchObject({ direction: 'down', reason: { type: 'flaw' } })
  })

  it('stops doing that for someone who keeps blurry clips', () => {
    const kept = examples.map(e => ({ ...e, ...blurry }))
    expect(
      suggestDestination(insight('x', [1, 0, 0], blurry), kept, swipe)
    ).toMatchObject({ direction: 'right' })
  })

  it('asks the decision model only where the user has not shown the way', () => {
    const decided = (destination: string | null, confidence = 0.9) => ({
      question: 'q',
      destination,
      confidence,
    })
    const suggest = (vector: number[], decision = decided('Move:B-Roll')) =>
      suggestDestination(insight('x', vector), examples, swipe, decision)

    expect(suggest([0, 0, 1])).toMatchObject({
      direction: 'left',
      reason: { type: 'decided' },
    })
    expect(suggest([1, 0, 0])).toMatchObject({ direction: 'right' })
    expect(suggest([0, 0, 1], decided('Move:B-Roll', 0.6))).toBeNull()
    expect(suggest([0, 0, 1], decided(null))).toBeNull()
    expect(suggest([0, 0, 1], decided('Move:Gone'))).toBeNull()
  })

  it('learns only from clips that were sorted', () => {
    const all = { a: insight('a', [1]), b: sorted('b', [1], 'Skip') }
    expect(learnedExamples(all).map(e => e.key)).toEqual(['b'])
  })
})

describe('takesOf', () => {
  it('groups takes of one shot, best first', () => {
    const take = (item: string, vector: number[], quality: number) => ({
      item,
      insight: insight(item, vector, { quality }),
    })
    const a = take('a', [1, 0], 0.4)
    const b = take('b', [1, 0.1], 0.8)
    const c = take('c', [0, 1], 0.9)
    expect(takesOf(a, [a, b, c]).map(t => t.item)).toEqual(['b', 'a'])
    expect(takesOf(c, [a, b, c])).toEqual([])
  })
})
