import assert from 'node:assert/strict'
import { access, mkdir } from 'node:fs/promises'
import { get } from 'node:http'
import { chromium } from 'playwright'

const url = process.env.PLAYTEST_URL ?? 'http://127.0.0.1:4173/'
const output = process.env.PLAYTEST_OUTPUT ?? 'playtest-results'
const systemBrowser = process.env.CHROMIUM_PATH ?? '/usr/bin/chromium'
const executablePath = await access(systemBrowser).then(() => systemBrowser, () => undefined)
const browser = await chromium.launch({
  executablePath,
  args: ['--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
await mkdir(output, { recursive: true })
const failures = []

async function open(options) {
  const context = await browser.newContext(options)
  await context.addInitScript(() => {
    const originalContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...options) {
      const context = originalContext.call(this, type, ...options)
      if (context && ['webgl', 'experimental-webgl', 'webgl2'].includes(type)) {
        window.playtestRenderer = type
      }
      return context
    }

    const Audio = window.AudioContext
    window.AudioContext = class extends Audio {
      constructor() {
        super()
        window.playtestAudio = this
        window.playtestAnalyser = this.createAnalyser()
      }
    }
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (destination, ...args) {
      if (destination instanceof AudioDestinationNode && window.playtestAnalyser) {
        connect.call(this, window.playtestAnalyser)
      }
      return connect.call(this, destination, ...args)
    }
  })
  const page = await context.newPage()
  page.setDefaultTimeout(25000)
  page.on('pageerror', error => failures.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error') failures.push(message.text())
  })
  page.on('requestfailed', request => failures.push(`${request.failure()?.errorText}: ${request.url()}`))
  page.on('response', response => {
    if (response.url().includes('/art/') && response.status() !== 304 &&
        !response.headers()['content-type']?.startsWith('image/')) {
      failures.push(`Artwork did not return an image: ${response.url()}`)
    }
    if (response.status() >= 400) failures.push(`${response.status()}: ${response.url()}`)
    if (new URL(response.url()).origin !== new URL(url).origin) failures.push(`External request: ${response.url()}`)
  })
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !document.querySelector('#begin').disabled)
  await page.evaluate(() => document.fonts.ready)
  return { context, page }
}

async function capture(page, name) {
  await page.screenshot({ path: `${output}/${name}.png`, fullPage: true, animations: 'disabled' })
}

const hp = page => page.locator('#hp').innerText()
const foeHp = page => page.locator('#enemy-hp').innerText()
const phase = page => page.locator('#game-stage').getAttribute('data-phase')
const energy = page => page.locator('#energy').getAttribute('aria-label')
const card = (page, id) => page.locator(`#hand [data-card="${id}"]:enabled`).first()

async function finishTurn(page) {
  const round = await page.locator('#round').innerText()
  await page.locator('#end-turn').click()
  await page.waitForFunction(previous =>
    document.querySelector('#game-stage').dataset.phase === 'lost' ||
    document.querySelector('#round').innerText !== previous, round)
}

async function play(page, id, attack) {
  await card(page, id).click()
  await page.locator(attack ? '#enemy' : '#confirm-card').click()
}

async function checkFit(page, selector, width, height = Infinity) {
  const bounds = await page.locator(selector).boundingBox()
  assert.ok(bounds && bounds.x >= -1 && bounds.x + bounds.width <= width + 1 &&
    bounds.y + bounds.height <= height + 1, `${selector} outside viewport: ${JSON.stringify(bounds)}`)
}

try {
  await new Promise((resolve, reject) => {
    get(url, response => {
      response.resume()
      if (response.statusCode === 200) resolve()
      else reject(new Error(`Playtest server returned ${response.statusCode}`))
    }).on('error', reject)
  })

  const { page, context } = await open({ viewport: { width: 1440, height: 900 } })
  assert.match(await page.title(), /The Last Deck/)
  assert.match(await page.evaluate(() => window.playtestRenderer), /webgl/)
  await capture(page, '01-title')
  await page.locator('#begin').click()
  assert.match(await hp(page), /^80/)
  assert.equal(await foeHp(page), '48 / 48')
  assert.equal(await page.locator('#hand button').count(), 5)
  assert.match(await page.locator('#intent').innerText(), /8 damage/)
  await page.waitForFunction(() => {
    const analyser = window.playtestAnalyser
    if (window.playtestAudio?.state !== 'running' || !analyser) return false
    const samples = new Float32Array(analyser.fftSize)
    analyser.getFloatTimeDomainData(samples)
    return samples.some(sample => Math.abs(sample) > 0.00001)
  })
  await page.mouse.move(20, 90)
  await page.waitForFunction(() => {
    const art = [...document.querySelectorAll('#hand img')]
    return art.length === 5 && art.every(img => img.complete && img.naturalWidth > 0)
  })
  await capture(page, '02-encounter')
  await card(page, 'strike').click()
  assert.equal(await foeHp(page), '48 / 48')
  await capture(page, '03-targeting')
  await page.locator('#enemy').click()
  assert.equal(await foeHp(page), '42 / 48')
  assert.equal(await energy(page), 'Energy 2 of 3')
  await play(page, 'flashlight', false)
  assert.match(await page.locator('#foreseen').innerText(), /Hollow Lunge/)
  assert.equal(await page.locator('#block').innerText(), '3')
  await play(page, 'shove', true)
  assert.match(await page.locator('#intent').innerText(), /6 damage/)
  assert.equal(await page.locator('#hand button:enabled').count(), 0)
  await finishTurn(page)
  assert.match(await hp(page), /^77/)
  assert.equal(await energy(page), 'Energy 3 of 3')
  assert.match(await page.locator('#intent').innerText(), /16 damage/)

  for (let round = 0; round < 12 && await phase(page) === 'player'; round++) {
    while (await card(page, 'strike').count() && await phase(page) === 'player') await play(page, 'strike', true)
    if (await phase(page) !== 'player') break
    if (await card(page, 'shove').count()) await play(page, 'shove', true)
    if (await phase(page) !== 'player') break
    if (await card(page, 'bandage').count()) await play(page, 'bandage', false)
    while (await card(page, 'guard').count()) await play(page, 'guard', false)
    await finishTurn(page)
  }
  assert.equal(await phase(page), 'won')
  await page.getByRole('heading', { name: 'CHOOSE ONE' }).waitFor()
  await page.waitForFunction(() => document.querySelectorAll('#reward-cards .reward-slot:not(.face-down)').length === 3)
  await capture(page, '04-reward')
  await page.locator('#reward-cards button').first().click()
  await page.waitForFunction(() => document.querySelector('#enemy-name')?.textContent === 'The Nurse')
  assert.equal(await page.locator('#enemy-name').innerText(), 'The Nurse')
  assert.equal(await page.locator('#deck-count').innerText(), '11')

  // Test Deck Inspection dialog & tabs
  await page.locator('#open-deck').click()
  await page.locator('#deck-dialog').waitFor({ state: 'visible' })
  assert.equal(await page.locator('#deck-grid .deck-card').count(), 11)
  await page.locator('.deck-tab[data-pile="draw"]').click()
  assert.equal(await page.locator('#deck-grid .deck-card').count(), 6)
  await capture(page, '05-deck-view')
  await page.locator('#close-deck').click()
  await capture(page, '05b-nurse')

  // Play a battle to defeat to test defeat + Deal Again
  for (let round = 0; round < 20 && await phase(page) === 'player'; round++) await finishTurn(page)
  assert.equal(await phase(page), 'lost')
  await page.getByRole('heading', { name: 'The House Remembers' }).waitFor()
  await capture(page, '06-defeat')
  await page.locator('#restart').click()
  assert.match(await hp(page), /^80/)
  assert.equal(await page.locator('#enemy-name').innerText(), 'The Crawling Man')
  await page.keyboard.press('1')
  await page.keyboard.press('Enter')
  assert.equal(await foeHp(page), '42 / 48')

  await page.keyboard.press('Space')
  await page.waitForFunction(() => document.querySelector('#round').textContent.includes('2'))

  await page.locator('#open-settings').click()
  await page.locator('#motion').check()
  await page.locator('#close-settings').click()
  await page.locator('#sound').click()
  await page.reload()
  await page.waitForFunction(() => !document.querySelector('#begin').disabled)
  assert.equal(await page.locator('#sound').getAttribute('aria-label'), 'Unmute sound')
  assert.match(await page.locator('#game-stage').getAttribute('class'), /reduce-motion/)
  await context.close()
  console.log('Desktop: WebGL, live audio, targeting, cards, victory, defeat, two restarts, keyboard, persistence')

  for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 1024, height: 600 }]) {
    const touch = viewport.width < 1024
    const { page, context } = await open({ viewport, isMobile: touch, hasTouch: touch, deviceScaleFactor: 1 })
    const action = touch ? 'tap' : 'click'
    await page.locator('#begin')[action]()
    await checkFit(page, '#hand', viewport.width, viewport.height)
    await checkFit(page, '#end-turn', viewport.width, viewport.height)
    await capture(page, `06-${viewport.width}x${viewport.height}`)
    await card(page, 'guard')[action]()
    await page.locator('#confirm-card')[action]()
    assert.equal(await page.locator('#block').innerText(), '5')
    await card(page, 'strike')[action]()
    await page.locator('#enemy')[action]()
    assert.equal(await foeHp(page), '42 / 48')
    await page.locator('#end-turn')[action]()
    await page.waitForFunction(() => document.querySelector('#round').textContent.includes('2'))
    assert.match(await hp(page), /^77/)
    await context.close()
    console.log(`${viewport.width}×${viewport.height}: ${action}, targeting, Block, draw, enemy turn`)
  }

  assert.deepEqual(failures, [])
  console.log('No browser errors, failed requests, HTTP errors, or external requests.')
} finally {
  await browser.close()
}
