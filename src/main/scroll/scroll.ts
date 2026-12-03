import type Page from '../lib/page.js'

/** A random number from `min` up to, but not including, `max`. */
function random(min: number, max: number): number {
  return min + Math.random() * (max - min)
}

function randomInt(min: number, max: number): number {
  return Math.floor(random(min, max + 1))
}

function chance(probability: number): boolean {
  return Math.random() < probability
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Scrolls the page once with the mouse wheel, varied the way a person scrolls:
 * a random distance, usually down but sometimes back up, in a random number of
 * uneven wheel steps, at a pointer position that drifts a little.
 *
 * Wheel events trigger the page's own scroll handling, so pages that load more
 * content as you scroll do so.
 */
export async function scrollLikeAPerson(page: Page): Promise<void> {
  const { result } = await page.send('Runtime.evaluate', {
    expression: '[window.innerWidth, window.innerHeight]',
    returnByValue: true
  })
  const [width, height] = result.value as [number, number]

  // Mostly down, by most of a screen. Sometimes back up a little, as if to
  // reread something.
  const up = chance(0.12)
  const distance = up ? -random(150, 450) : random(0.4, 1.1) * height

  // Somewhere in the middle of the page, away from the edges.
  let x = random(0.3, 0.7) * width
  let y = random(0.35, 0.65) * height
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })

  const steps = randomInt(3, 9)
  for (let step = 0; step < steps; step++) {
    x += random(-4, 4)
    y += random(-3, 3)
    await page.send('Input.dispatchMouseEvent', {
      type: 'mouseWheel',
      x,
      y,
      deltaX: 0,
      deltaY: (distance / steps) * random(0.7, 1.3)
    })
    await delay(random(16, 70))
  }
}

/**
 * How long to pause after a scroll, in milliseconds. Usually one to two
 * seconds, now and then long enough to read a post.
 */
export function pauseAfterScroll(): number {
  return chance(0.08) ? random(3_000, 7_000) : random(700, 2_200)
}
