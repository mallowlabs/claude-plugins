# usage-band

A Claude Code mod that shows context, 5-hour and 7-day usage above the prompt in the Claude desktop app.

The desktop app has its own usage display, so this mod is mostly a small example of drawing a band above the prompt.
The terminal is left alone, since the `statusLine` setting already covers it there.

## Installation

At the prompt of a terminal session:

```
/plugin install usage-band --marketplace mallowlabs/claude-plugins
```

From a shell:

```bash
claude plugin install usage-band --marketplace mallowlabs/claude-plugins
```

In the desktop app, click + next to the prompt box, then Plugins, Add marketplace with `mallowlabs/claude-plugins`, then Add plugin.

The 5-hour and 7-day figures appear after the first response of a session.
