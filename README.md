# claude-plugins

A plugin marketplace for Claude Code.

## Plugins

| Plugin | Description |
| --- | --- |
| [pr-panel](plugins/pr-panel) | Lists open pull requests across your repositories in a side pane |
| [usage-band](plugins/usage-band) | Shows context, 5-hour and 7-day usage above the prompt in the desktop app |

## Installation

At the prompt of a terminal session:

```
/plugin install <plugin> --marketplace mallowlabs/claude-plugins
```

From a shell:

```bash
claude plugin install <plugin> --marketplace mallowlabs/claude-plugins
```

In the desktop app, click + next to the prompt box, then Plugins, Add marketplace with `mallowlabs/claude-plugins`, then Add plugin.

## Development

Link a working copy into the personal skills folder to try it in every new session:

```bash
ln -s "$PWD/plugins/<plugin>" ~/.claude/skills/<plugin>
```

Check it before committing:

```bash
claude plugin validate .
claude plugin validate plugins/<plugin>
claude plugin test plugins/<plugin>
```

To add a plugin, put it in `plugins/<plugin>` and list it in `.claude-plugin/marketplace.json`. Bump `version` in its `plugin.json` on every change, so that installed copies update.

## License

MIT. See [LICENSE](./LICENSE).
