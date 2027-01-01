export type PullRequest = {
  number: number
  title: string
  url: string
  author: string
  avatarUrl?: string
  updatedAt: string
  isDraft: boolean
  isApproved: boolean
  isConflicting: boolean
  checks: string
}
export type Repository = { name: string; pullRequests: PullRequest[] }
// Rounded icons as SVG markup by avatar URL; empty for one that cannot be drawn.
export type Icons = Record<string, string>
export type Listing = {
  // Empty means the account gh is signed in to.
  owners: string[]
  repositories: Repository[]
  total: number
  fetchedAt: number
  isLoading: boolean
  error: string
}

declare module 'claude-code' {
  interface PluginState {
    'pr-panel': { listing: Listing; icons: Icons; areDraftsHidden: boolean }
  }
}
