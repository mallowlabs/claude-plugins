# pr-panel

A Claude Code mod that lists open pull requests across your repositories in a side pane.
The search is the one that [gh-list-prs](https://github.com/suer/gh-list-prs) runs.

## Requirements

- [GitHub CLI](https://cli.github.com/), signed in with `gh auth login`

## Installation

At the prompt of a terminal session:

```
/plugin install pr-panel --marketplace mallowlabs/claude-plugins
```

From a shell:

```bash
claude plugin install pr-panel --marketplace mallowlabs/claude-plugins
```

In the desktop app, click + next to the prompt box, then Plugins, Add marketplace with `mallowlabs/claude-plugins`, then Add plugin.

## Usage

```
/list-prs [owner...]
```

- Without an owner, it lists the repositories of the account `gh` is signed in to.
- The pane refreshes every five minutes while it is open.
- It shows up to 50 pull requests in total.
- Author icons are drawn in the desktop app only.
