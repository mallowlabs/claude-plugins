import { expect, mock, test } from 'claude-code/testing'

import { isOwner, roundedIcon, searchArgv } from './github'

const PANE = {
  plugin: 'pr-panel',
  component: 'Pane',
  requestId: 'pr-panel',
  surface: 'desktop',
  props: {
    title: 'Pull requests',
    isFocused: false,
    bodyColumns: 40,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 20 },
    view: {},
  },
} as const

const AVATAR = 'https://avatars.githubusercontent.com/u/1?s=40'
const PNG = 'iVBORw0KGgoAAAAN'
const ICON = roundedIcon(atob(PNG))

const node = (number: number, repo: string, state: string | null, extra = {}) => ({
  number,
  title: `Change ${number}`,
  url: `https://github.com/${repo}/pull/${number}`,
  updatedAt: '2026-12-31T22:00:00Z',
  isDraft: false,
  reviewDecision: null,
  mergeable: 'MERGEABLE',
  author: { login: 'octocat', avatarUrl: AVATAR },
  repository: { nameWithOwner: repo },
  commits: { nodes: [{ commit: { statusCheckRollup: state && { state } } }] },
  ...extra,
})

const NODES = [
  node(1, 'octo/b', 'FAILURE'),
  node(2, 'octo/a', 'SUCCESS'),
  node(3, 'octo/b', null, { isDraft: true, mergeable: 'CONFLICTING' }),
]

const ran = (exitCode: number, stdout: string, stderr = '') => ({
  value: {
    exitCode,
    stdout,
    stderr,
    isStdoutTruncated: false,
    isStderrTruncated: false,
  },
})

test('refresh lists pull requests by repository', async ($, on) => {
  // A hooked fetch answers text, so the picture is seeded as already loaded.
  on('state.get', (_, e, next) =>
    e.key === 'icons'
      ? { value: { value: { [AVATAR]: ICON }, version: 1 } }
      : next(e),
  )
  mock.clock(on, { now: Date.parse('2027-01-01T00:00:00Z') })
  on('process.run', () =>
    ran(0, JSON.stringify({ data: { search: { issueCount: 3, nodes: NODES } } })),
  )

  const ui = await $.ui.mount(PANE)
  await ui.press({ key: 'refresh' })

  expect(await ui.find({ type: 'Text', text: /3 open · 1 failing/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^octo\/a$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /Change 2/ })).toBeDefined()
  expect(
    await ui.find({ type: 'Text', text: /octocat · 2h ago · draft · conflict/ }),
  ).toBeDefined()
  expect((await ui.find({ type: 'Svg' }))?.props.source).toBe(ICON)
  await ui.unmount()
})

test('each review decision has its own label and color', async ($, on) => {
  mock.clock(on, { now: 0 })
  on('http.fetch', () => ({
    value: { status: 404, ok: false, headers: {}, text: '' },
  }))
  const nodes = [
    node(1, 'octo/a', 'SUCCESS', { reviewDecision: 'APPROVED' }),
    node(2, 'octo/a', 'SUCCESS', { reviewDecision: 'CHANGES_REQUESTED' }),
    node(3, 'octo/a', 'SUCCESS', { reviewDecision: 'REVIEW_REQUIRED' }),
  ]
  on('process.run', () =>
    ran(0, JSON.stringify({ data: { search: { issueCount: 3, nodes } } })),
  )

  const ui = await $.ui.mount(PANE)
  await ui.press({ key: 'refresh' })

  const colorOf = async (text: RegExp) =>
    (await ui.find({ type: 'Text', text }))?.props.color
  expect(await colorOf(/^✓ approved$/)).toBe('success')
  expect(await colorOf(/^changes requested$/)).toBe('error')
  expect(await colorOf(/^review required$/)).toBe('warning')
  await ui.unmount()
})

test('drafts can be hidden and shown again', async ($, on) => {
  mock.clock(on, { now: 0 })
  on('http.fetch', () => ({
    value: { status: 404, ok: false, headers: {}, text: '' },
  }))
  on('process.run', () =>
    ran(0, JSON.stringify({ data: { search: { issueCount: 3, nodes: NODES } } })),
  )

  const ui = await $.ui.mount(PANE)
  await ui.press({ key: 'refresh' })
  await ui.press({ key: 'drafts' })

  expect(await ui.find({ type: 'Text', text: /Change 3/ })).toBe(undefined)
  expect(await ui.find({ type: 'Text', text: /Change 1/ })).toBeDefined()

  await ui.press({ key: 'drafts' })
  expect(await ui.find({ type: 'Text', text: /Change 3/ })).toBeDefined()
  await ui.unmount()
})

test('an avatar that cannot be drawn is left out', async ($, on) => {
  mock.clock(on, { now: 0 })
  on('http.fetch', () => ({
    value: { status: 200, ok: true, headers: {}, text: 'JFIF' },
  }))
  on('process.run', () =>
    ran(0, JSON.stringify({ data: { search: { issueCount: 3, nodes: NODES } } })),
  )

  const ui = await $.ui.mount(PANE)
  await ui.press({ key: 'refresh' })

  expect(await ui.find({ type: 'Text', text: /Change 2/ })).toBeDefined()
  expect(await ui.find({ type: 'Svg' })).toBe(undefined)
  await ui.unmount()
})

test('a gh failure is shown', async ($, on) => {
  mock.clock(on, { now: 0 })
  on('process.run', () => ran(1, '', 'not logged in'))

  const ui = await $.ui.mount(PANE)
  await ui.press({ key: 'refresh' })

  expect(await ui.find({ type: 'Text', text: /not logged in/ })).toBeDefined()
  await ui.unmount()
})

test('owners scope the search and cannot add qualifiers', () => {
  expect(searchArgv(['a', 'b']).at(-1)).toBe(
    'q=is:open is:pr archived:false org:a org:b',
  )
  expect(searchArgv([]).at(-1)).toBe('q=is:open is:pr archived:false user:@me')
  expect(isOwner('mallowlabs')).toBe(true)
  expect(isOwner('a:b')).toBe(false)
})

test('an icon embeds PNG and JPEG alone', () => {
  expect(ICON.includes(`data:image/png;base64,${PNG}`)).toBe(true)
  expect(roundedIcon(atob('/9j/4AAQSkZJRgAB')).includes('data:image/jpeg')).toBe(true)
  expect(roundedIcon('<svg onload="x">')).toBe('')
})
