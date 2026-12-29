# Add-ons for T3 Code

This branch is T3 Code's release tag plus the web UI's add-ons and a theme.

- `apps/web/src/addons/`: the Handoff button, the agent's latest words on sidebar cards, the
  Threads / Projects switch, Card display, and tabs beside the chat. T3's own files only get the
  few lines that mount them.
- `addons/themes/`: themes. Copy one into `~/.t3/userdata/themes/`, then pick it in
  **Settings → Appearance**.

It shows Tern's name and logo (`apps/web/src/addons/brand/`, `apps/web/public/`). Texts about the T3 Code
app, its server and T3 Connect keep their names, as they are about those.

## Use it

```sh
curl -fsSL https://raw.githubusercontent.com/cuong95nddev/t3code-fork/mine/addons/install.sh | sh
```

It downloads the build from this repository's Releases into `~/.t3/custom-frontend`, and the themes
into `~/.t3/userdata/themes`. The first time, choose that folder in **View → Use Custom Frontend…**.
Run it again to update; the app reloads by itself.

To build it yourself: `pnpm install`, then `../../node_modules/.bin/vp build` in `apps/web`.

## Release

A push to `mine` builds the web UI and publishes it as `web-v<version>`, the version being the one
in `addons/T3_VERSION`. To follow a new version of the app (**About T3 Code**):

```sh
git fetch --depth 1 upstream tag v<new> --no-tags
git rebase --onto v<new> v<old>
echo <new> > addons/T3_VERSION
```

Then install, build and test, commit, and `git push --force-with-lease`.

This is an unofficial fork of the T3 Code source, not affiliated with, endorsed by, or maintained by
T3 Tools. T3 Code's name and logos are T3 Tools' (`TRADEMARK.md`).
