# Add-ons for T3 Code

This branch is T3 Code's release tag plus two commits: the web UI's add-ons and a theme.

- `apps/web/src/addons/`: the Handoff button, the agent's latest words on sidebar cards, the
  Threads / Projects switch, Card display, and tabs beside the chat. T3's own files only get the
  few lines that mount them.
- `addons/themes/`: themes. Copy one into `~/.t3/userdata/themes/`, then pick it in
  **Settings → Appearance**.

## Use it

```sh
pnpm install
cd apps/web && ../../node_modules/.bin/vp build
```

In the desktop app, **View → Use Custom Frontend…** and choose `apps/web/dist`.

## Update

The build should match the installed app (**About T3 Code**):

```sh
git fetch --depth 1 upstream tag v<version> --no-tags
git rebase --onto v<version> HEAD~2
```

Then install and build again.
