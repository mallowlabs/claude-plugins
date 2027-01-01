export type Meter = { label: string; percent: number; resetsAt?: string }
export type Snapshot = { meters: Meter[]; now: number }

declare module 'claude-code' {
  interface PluginState {
    'usage-band': { snapshot: Snapshot | null }
  }
}
