import { describe, expect, it } from 'vitest'
import ar from '../../locales/ar.json'
import en from '../../locales/en.json'
import fr from '../../locales/fr.json'

/** Plural forms differ between languages, so compare keys without them. */
const baseKeys = (translations: Record<string, string>) =>
  [
    ...new Set(
      Object.keys(translations).map(key =>
        key.replace(/_(zero|one|two|few|many|other)$/, '')
      )
    ),
  ].sort()

describe('locales', () => {
  it.each([
    ['fr', fr],
    ['ar', ar],
  ])('%s has the same strings as English', (_, translations) => {
    expect(baseKeys(translations)).toEqual(baseKeys(en))
  })
})
