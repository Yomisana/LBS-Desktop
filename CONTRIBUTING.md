# Contributing to LBS Desktop

Issues and pull requests in English or Traditional Chinese are welcome. For security issues, follow [SECURITY.md](SECURITY.md).

## Development

Use Node.js 24 or newer and the pnpm version in [package.json](package.json). Start with `pnpm install --frozen-lockfile`. The package is marked private to prevent accidental publication to npm. Source contributions use the [MIT license](LICENSE).

- [index.js](index.js) starts Electron. [app.js](src/core/app.js) handles lifecycle and single-instance behavior.
- [windows.js](src/core/windows.js) coordinates the splash, fullscreen window, shortcuts and retries. [policy.js](src/core/policy.js) controls navigation, downloads and permissions.
- [src/resource](src/resource/) holds the script-free startup screen and original SVG icon. Keep it independent of remote content.
- [tools/recover.cjs](tools/recover.cjs) reads historical installers as data. It is optional and excluded from the app.

## Before opening a pull request

1. Run `pnpm test`. For window changes, also run `pnpm run test:desktop` in a desktop session. The integration test serves a local response for the game URL and needs no account.
2. For dependency changes, include the lockfile, run `pnpm audit` and rebuild the Windows package. Review the scoped overrides in [pnpm-workspace.yaml](pnpm-workspace.yaml) when upgrading Electron Builder.
3. Run `pnpm run dist:win` followed by `pnpm run check:win` for packaging changes. Install a full version of 7-Zip for the additional comparison of the installer's embedded ASAR. The Linux build patch selects Electron Builder's existing NSIS uninstaller reader on Linux. Recheck the patch when changing the builder version.
4. Review `git diff --cached` and your commit email. Keep local profiles, private settings, signing material, extracted packages and build outputs out of Git.
5. Describe the behavior change, OS and tests run. Include a screenshot for visual changes if it contains no personal information.

Keep game content on the official site. Please do not add game assets, account data, copied web scripts, trackers or changes that bypass site restrictions.

## Release checks

Use a clean checkout. Confirm that both the source and binary notices are present, test install and uninstall on Windows x64, and check startup, switching apps, reconnecting after an offline start and quitting. The CI workflow is read-only and does not publish artifacts.
