import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Listing, PullRequest } from '../types'
import { isOwner, parseSearch, roundedIcon, searchArgv } from './github'

const PANE = 'pr-panel'
const REFRESH_MS = 5 * 60_000

const EMPTY: Listing = {
  owners: [],
  repositories: [],
  total: 0,
  fetchedAt: 0,
  isLoading: false,
  error: '',
}
const listing = atom({ plugin: 'pr-panel', key: 'listing' } as const, EMPTY)

const areDraftsHidden = atom(
  { plugin: 'pr-panel', key: 'areDraftsHidden' } as const,
  false,
)
const icons = atom({ plugin: 'pr-panel', key: 'icons' } as const, {})

const fetchIcon = async ($: EngineInterface, url: string) => {
  let bytes = ''
  const stream = $.http.stream(url, { timeoutMs: 10_000 }, { as: 'bytes' })
  for await (const { base64 } of stream) bytes += atob(base64 ?? '')
  const { ok } = await stream.result
  if (!ok) throw new Error('avatar request failed')
  return roundedIcon(bytes)
}

const fetchIcons = async ($: EngineInterface) => {
  const known = await read($, icons)
  const { repositories } = await read($, listing)
  const urls = new Set(
    repositories.flatMap(repo => repo.pullRequests.map(pr => pr.avatarUrl ?? '')),
  )
  const missing = [...urls].filter(url => url !== '' && known[url] === undefined)
  // One that fails is left out, so the next refresh tries it again.
  const loaded = await Promise.all(
    missing.map(url =>
      fetchIcon($, url).then(icon => [[url, icon] as const], () => []),
    ),
  )
  if (loaded.flat().length > 0) {
    await update($, icons, old => ({ ...old, ...Object.fromEntries(loaded.flat()) }))
  }
}

const fetchListing = async ($: EngineInterface, owners: string[]) => {
  await update($, listing, old => ({ ...old, owners, isLoading: true }))

  let result: Partial<Listing>
  try {
    const { exitCode, stdout, stderr } = await $.process.run(searchArgv(owners))
    result =
      exitCode === 0
        ? { ...parseSearch(stdout), fetchedAt: await $.clock.now(), error: '' }
        : { error: stderr.trim().slice(0, 300) || `gh exited with ${exitCode}` }
  } catch (error) {
    result = { error: String(error).slice(0, 300) }
  }

  // A later request for other owners may have overtaken this one.
  await update($, listing, old =>
    old.owners.join() === owners.join()
      ? { ...old, ...result, isLoading: false }
      : old,
  )
  await fetchIcons($)
}

const refresh = async ($: EngineInterface) =>
  fetchListing($, (await read($, listing)).owners)

const age = (from: string, now: number) => {
  const minutes = Math.max(0, Math.floor((now - Date.parse(from)) / 60_000))
  if (minutes < 60) return `${minutes}m ago`
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`
  return `${Math.floor(minutes / 1440)}d ago`
}

const checkMark = (checks: string) => {
  switch (checks) {
    case 'SUCCESS':
      return { mark: '✔', color: 'success' }
    case 'FAILURE':
    case 'ERROR':
      return { mark: '✘', color: 'error' }
    case 'PENDING':
    case 'EXPECTED':
      return { mark: '●', color: 'warning' }
    default:
      return { mark: '–', color: 'inactive' }
  }
}

const reviewLabel = (review: string | undefined) => {
  switch (review) {
    case 'APPROVED':
      return { label: '✓ approved', color: 'success' }
    case 'CHANGES_REQUESTED':
      return { label: 'changes requested', color: 'error' }
    case 'REVIEW_REQUIRED':
      return { label: 'review required', color: 'warning' }
    default:
      return undefined
  }
}

const notes = (pr: PullRequest, now: number) =>
  [
    pr.author,
    age(pr.updatedAt, now),
    pr.isDraft && 'draft',
    pr.isConflicting && 'conflict',
  ]
    .filter(Boolean)
    .join(' · ')

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    await $.command.register({
      name: 'list-prs',
      description: 'List open pull requests in a side pane',
      argumentHint: '[owner...]',
      immediate: true,
    })
    const refreshIfOpen = async () => {
      if ((await $.ui.panes()).some(pane => pane.id === PANE)) await refresh($)
    }
    $.clock.every(REFRESH_MS, refreshIfOpen)
    // The pane outlives a reload of this module.
    void refreshIfOpen()
    return result
  })

  on('command.run', { command: 'list-prs' }, async ($, e) => {
    const owners = e.args.split(/\s+/).filter(Boolean)
    const invalid = owners.find(owner => !isOwner(owner))
    if (invalid) {
      return { text: `Not a GitHub owner: ${invalid}`, isTextDisplayOnly: true }
    }
    await $.ui.open({ id: PANE, title: 'Pull requests' })
    await fetchListing($, owners)
    const { total, error } = await read($, listing)
    return {
      text: error || `${total} open pull requests.`,
      isTextDisplayOnly: true,
    }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Button, Link, Text } = $.ui.resolve(e)
    // The terminal has no Svg.
    const Svg = e.surface === 'desktop' ? $.ui.resolve(e).Svg : undefined
    const { owners, repositories, total, fetchedAt, isLoading, error } =
      await read($, listing)
    const iconByUrl = await read($, icons)
    const isHidingDrafts = await read($, areDraftsHidden)
    const all = repositories.flatMap(repo => repo.pullRequests)
    const drafts = all.filter(pr => pr.isDraft).length
    const shown = repositories
      .map(repo => ({
        ...repo,
        pullRequests: repo.pullRequests.filter(pr => !(isHidingDrafts && pr.isDraft)),
      }))
      .filter(repo => repo.pullRequests.length > 0)
    const failing = all.filter(pr => checkMark(pr.checks).mark === '✘').length
    const summary = `${total} open${failing > 0 ? ` · ${failing} failing` : ''}`

    if (e.props.placement === 'widget') return <Text>{summary}</Text>

    return (
      <Box flexDirection="column" gap={1}>
        <Box justifyContent="space-between" alignItems="center" gap={1}>
          <Text dimColor>
            {[owners.join(', '), fetchedAt > 0 && summary].filter(Boolean).join(' · ')}
          </Text>
          <Box gap={1}>
            {drafts > 0 && (
              <Button
                key="drafts"
                label={`${isHidingDrafts ? 'Show' : 'Hide'} drafts (${drafts})`}
                onPress={() => update($, areDraftsHidden, old => !old)}
              />
            )}
            <Button
              key="refresh"
              label={isLoading ? 'Loading…' : 'Refresh'}
              onPress={() => refresh($)}
            />
          </Box>
        </Box>
        {error !== '' && <Text color="error">{error}</Text>}
        {fetchedAt > 0 && total === 0 && <Text dimColor>No open pull requests.</Text>}
        {shown.map(repo => (
          <Box flexDirection="column">
            <Text weight="semibold">{repo.name}</Text>
            {repo.pullRequests.map(pr => {
              const { mark, color } = checkMark(pr.checks)
              const icon = iconByUrl[pr.avatarUrl ?? '']
              const review = reviewLabel(pr.review)
              return (
                <Box gap={1} alignItems="flex-start">
                  <Text color={color}>{mark}</Text>
                  <Box flexDirection="column" flexGrow={1} flexShrink={1}>
                    <Text dimColor={pr.isDraft}>
                      <Link href={pr.url}>{`#${pr.number}`}</Link> {pr.title}
                    </Text>
                    <Box columnGap={1} alignItems="center" flexWrap="wrap">
                      {Svg && icon && <Svg source={icon} width={16} height={16} alt=" " />}
                      <Text size="caption" dimColor>{notes(pr, fetchedAt)}</Text>
                      {review && (
                        <Text size="caption" weight="semibold" color={review.color}>
                          {review.label}
                        </Text>
                      )}
                    </Box>
                  </Box>
                </Box>
              )
            })}
          </Box>
        ))}
        {total > all.length && (
          <Text dimColor>{`Showing ${all.length} of ${total}.`}</Text>
        )}
      </Box>
    )
  })
}
