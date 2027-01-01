import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Meter, Snapshot } from '../types'

const snapshot = atom({ plugin: 'usage-band', key: 'snapshot' } as const, null)

const WINDOWS = [
  { kind: 'five_hour', label: '5h' },
  { kind: 'seven_day', label: '7d' },
]

const refresh = async ($: EngineInterface) => {
  const { context, rateLimits } = await $.session.usage()
  const meters: Meter[] = []

  if (context.percent !== undefined) {
    meters.push({ label: 'Ctx', percent: context.percent })
  }
  for (const { kind, label } of WINDOWS) {
    const limit = rateLimits.find(l => l.kind === kind)
    if (limit) {
      const { percentUsed: percent, resetsAt } = limit
      meters.push(resetsAt ? { label, percent, resetsAt } : { label, percent })
    }
  }

  const value: Snapshot = { meters, now: await $.clock.now() }
  await update($, snapshot, () => value)
}

const remaining = (resetsAt: string | undefined, now: number) => {
  const minutes = resetsAt ? Math.floor((Date.parse(resetsAt) - now) / 60_000) : 0
  if (!(minutes > 0)) return ''
  const d = Math.floor(minutes / 1440)
  const h = Math.floor((minutes % 1440) / 60)
  const m = minutes % 60
  if (d > 0) return ` (${d}d${h}h)`
  return h > 0 ? ` (${h}h${m}m)` : ` (${m}m)`
}

const levelColor = (percent: number) =>
  percent >= 80 ? 'error' : percent >= 50 ? 'warning' : 'success'

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    await refresh($)
    // Keeps the time-to-reset current while the session is idle.
    $.clock.every(60_000, () => refresh($))
    return result
  })

  on('session.measure', async ($, e, next) => {
    await refresh($)
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    // The terminal already has the statusLine command.
    if (e.surface === 'terminal' || e.props.hasSurvey) return next(e)

    const current = await read($, snapshot)
    if (!current || current.meters.length === 0) return next(e)

    const { Box, Text } = $.ui.resolve(e)

    return (
      <Box columnGap={2} flexWrap="wrap">
        {current.meters.map(({ label, percent, resetsAt }) => (
          <Box gap={1} alignItems="center">
            <Text size="caption" dimColor>{label}</Text>
            <Box width={8} height={0.3} backgroundColor="promptBorder">
              <Box
                width={`${Math.min(100, Math.round(percent))}%`}
                height={0.3}
                backgroundColor={levelColor(percent)}
              />
            </Box>
            <Text size="caption" tabular>
              {`${Math.floor(percent)}%${remaining(resetsAt, current.now)}`}
            </Text>
          </Box>
        ))}
      </Box>
    )
  })
}
