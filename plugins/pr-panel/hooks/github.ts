import type { PullRequest, Repository } from '../types'

// The search that https://github.com/suer/gh-list-prs runs.
const QUERY = `query($q: String!) {
  search(first: 50, type: ISSUE, query: $q) {
    issueCount
    nodes {
      ... on PullRequest {
        number title url updatedAt isDraft reviewDecision mergeable
        author { login avatarUrl(size: 40) }
        repository { nameWithOwner }
        commits(last: 1) { nodes { commit { statusCheckRollup { state } } } }
      }
    }
  }
}`

type Node = {
  number: number
  title: string
  url: string
  updatedAt: string
  isDraft: boolean
  reviewDecision: string | null
  mergeable: string
  author: { login: string; avatarUrl: string } | null
  repository: { nameWithOwner: string }
  commits: { nodes: { commit: { statusCheckRollup: { state: string } | null } }[] }
}

export const isOwner = (name: string) => /^[A-Za-z0-9][A-Za-z0-9-]*$/.test(name)

export const searchArgv = (owners: string[]) => {
  const scope = owners.length > 0 ? owners.map(o => `org:${o}`) : ['user:@me']
  const q = ['is:open', 'is:pr', 'archived:false', ...scope].join(' ')
  return ['gh', 'api', 'graphql', '-f', `query=${QUERY}`, '-f', `q=${q}`]
}

const MAX_AVATAR_BYTES = 32 * 1024

const mediaType = (bytes: string) => {
  if (bytes.startsWith('\x89PNG\r\n')) return 'image/png'
  return bytes.startsWith('\xff\xd8\xff') ? 'image/jpeg' : ''
}

// No element has a corner radius, so an SVG clips the picture.
export const roundedIcon = (bytes: string) => {
  const type = mediaType(bytes)
  if (type === '' || bytes.length > MAX_AVATAR_BYTES) return ''
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">' +
    '<defs><clipPath id="r"><rect width="16" height="16" rx="8"/></clipPath></defs>' +
    // Shows the rounded shape behind a transparent picture too.
    '<rect width="16" height="16" rx="8" fill="#fff"/>' +
    `<image width="16" height="16" clip-path="url(#r)" href="data:${type};base64,${btoa(bytes)}"/>` +
    '</svg>'
  )
}

const toPullRequest = (node: Node): PullRequest => ({
  number: node.number,
  title: node.title.replace(/\p{Cc}/gu, ''),
  url: node.url,
  author: node.author?.login ?? 'ghost',
  ...(node.author && { avatarUrl: node.author.avatarUrl }),
  updatedAt: node.updatedAt,
  isDraft: node.isDraft,
  isApproved: node.reviewDecision === 'APPROVED',
  isConflicting: node.mergeable === 'CONFLICTING',
  checks: node.commits.nodes[0]?.commit.statusCheckRollup?.state ?? '',
})

export const parseSearch = (stdout: string) => {
  const { search } = JSON.parse(stdout).data as {
    search: { issueCount: number; nodes: Node[] }
  }
  const byName = new Map<string, PullRequest[]>()
  for (const node of search.nodes) {
    const name = node.repository.nameWithOwner
    byName.set(name, [...(byName.get(name) ?? []), toPullRequest(node)])
  }
  const repositories: Repository[] = [...byName]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([name, list]) => ({
      name,
      pullRequests: list.sort((a, b) => b.number - a.number),
    }))

  return { repositories, total: search.issueCount }
}
