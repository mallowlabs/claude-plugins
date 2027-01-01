import { expect, mock, test } from 'claude-code/testing'

import { BAR_WIDTH, barSvg } from './bar'

const BAND = {
  plugin: 'usage-band',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns: 80,
    scroll: { offset: 0, bodyRows: 10 },
    view: {},
  },
} as const

test('draws usage on desktop and leaves the terminal alone', async ($, on) => {
  mock.clock(on, { now: Date.parse('2027-01-01T00:00:00Z') })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({
    value: {
      startedAt: 0,
      context: { window: 200000, percent: 12 },
      rateLimits: [
        { kind: 'five_hour', percentUsed: 55.5, resetsAt: '2027-01-01T02:30:00Z' },
        { kind: 'seven_day', percentUsed: 81, resetsAt: '2027-01-04T05:00:00Z' },
      ],
    },
  }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /12%/ }))?.text).toBe('12%')
  expect((await ui.find({ type: 'Text', text: /55%/ }))?.text).toBe('55% (2h30m)')
  expect((await ui.find({ type: 'Text', text: /81%/ }))?.text).toBe('81% (3d5h)')
  expect((await ui.find({ type: 'Svg' }))?.props.source).toBe(barSvg(12))
  await ui.unmount()

  const terminal = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await terminal.find({ type: 'Text', text: /55%/ })).toBe(undefined)
  await terminal.unmount()
})

test('the bar turns yellow, then red, and stays in its track', () => {
  expect(barSvg(74).includes('#407bd9')).toBe(true)
  expect(barSvg(75).includes('#d9a33c')).toBe(true)
  expect(barSvg(90).includes('#d9534f')).toBe(true)
  expect(barSvg(0).includes('<rect width="0"')).toBe(true)
  expect(barSvg(1).includes('<rect width="2"')).toBe(true)
  expect(barSvg(150).includes(`<rect width="${BAR_WIDTH}" height="4" fill="#d9534f"`)).toBe(true)
})
