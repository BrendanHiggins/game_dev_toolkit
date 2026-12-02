import { describe, expect, it } from 'vitest'
import {
  RANDOMIZER_PRESETS,
  applyRandomizerPreset,
  createDefaultRandomizer,
  resolveBrushDynamics
} from '../../../src/renderer/src/texturePaint/lib/brushEngine'
import type { BrushSettings } from '../../../src/renderer/src/texturePaint/lib/types'

function makeSettings(): BrushSettings {
  return {
    size: 40,
    opacity: 80,
    flow: 90,
    hardness: 70,
    spacing: 15,
    angle: 10,
    angleJitter: 0,
    sizeJitter: 0,
    scatter: 5,
    paintSource: 'color',
    textureScale: 100,
    randomizer: createDefaultRandomizer()
  }
}

describe('brushRandomizer', () => {
  it('applies min / normal / max / ultra presets and respects lock-outs', () => {
    let rand = createDefaultRandomizer()
    // Lock opacity so presets cannot overwrite it
    rand = {
      ...rand,
      opacity: { enabled: true, locked: true, min: 77, max: 88 }
    }

    const ultra = applyRandomizerPreset(rand, 'ultra')
    expect(ultra.enabled).toBe(true)
    expect(ultra.preset).toBe('ultra')
    expect(ultra.size.min).toBe(RANDOMIZER_PRESETS.ultra.size.min)
    expect(ultra.size.max).toBe(RANDOMIZER_PRESETS.ultra.size.max)
    // Locked opacity must remain untouched
    expect(ultra.opacity.locked).toBe(true)
    expect(ultra.opacity.min).toBe(77)
    expect(ultra.opacity.max).toBe(88)
  })

  it('resolves dynamics within min/max limiters and holds locked params at base value', () => {
    const settings = makeSettings()
    settings.randomizer = applyRandomizerPreset(settings.randomizer, 'max')
    settings.randomizer.opacity.locked = true // lock opacity to base 80
    settings.randomizer.size = { enabled: true, locked: false, min: 50, max: 150 } // 20..60 px

    // Deterministic RNG returning 0 then 1
    const low = resolveBrushDynamics(settings, () => 0)
    const high = resolveBrushDynamics(settings, () => 1)

    expect(low.size).toBeCloseTo(20, 5)
    expect(high.size).toBeCloseTo(60, 5)
    expect(low.opacity).toBe(80)
    expect(high.opacity).toBe(80)
    expect(low.flow).toBe(RANDOMIZER_PRESETS.max.flow.min)
    expect(high.flow).toBe(RANDOMIZER_PRESETS.max.flow.max)
    expect(low.scatter).toBe(RANDOMIZER_PRESETS.max.scatter.min)
    expect(high.scatter).toBe(RANDOMIZER_PRESETS.max.scatter.max)
  })
})
