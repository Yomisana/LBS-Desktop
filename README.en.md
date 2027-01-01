<img src="src/resource/icon.svg" alt="" width="72">

# LBS Desktop

[繁體中文](README.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [MIT license](LICENSE)

An unofficial Windows desktop client for [Little Big Snake](https://littlebigsnake.com/). The website opens in a fullscreen Electron window, so moving the pointer to the top edge keeps the browser tab bar out of the way.

**An internet connection is required.** This project supplies the window, startup screen and keyboard shortcuts. The game runs on the official site. Its code, art, music and servers are outside the scope of this repository.

## Run from source

Install [Node.js](https://nodejs.org/) 24 or later and [pnpm](https://pnpm.io/installation) 12.31.0 on Windows x64. Extract the source archive and double-click `Start.cmd`, or run these commands from the project root.

```sh
pnpm install --frozen-lockfile
pnpm start
```

The first launch downloads Electron. You do not need an old installer to build or run the current version.

| Shortcut | Action |
| --- | --- |
| Alt + Tab, Win + Tab | Switch windows |
| Win + D | Show the desktop |
| F5 | Reload the site home page. This may interrupt play. |
| Ctrl + Q, Alt + F4 | Quit |

The desktop UI uses Traditional Chinese for Chinese system locales and English otherwise. The website handles its own language settings.

## Privacy and limitations

The site runs in a sandboxed renderer with context isolation and no Node.js integration. Main-frame navigation is restricted to HTTPS on the game domain and its subdomains. Popups, downloads and permission requests other than fullscreen are blocked. Some third-party logins and external links may fail.

Site cookies and login state may persist in the local profile. The client adds no telemetry or automatic updates. Keep the profile private.

## Test and build

| Command | Purpose |
| --- | --- |
| `pnpm test` | Run offline unit tests for the client and recovery utility |
| `pnpm run test:desktop` | Exercise the real Electron windows against a local fixture in a desktop session |
| `pnpm run dist:win` | Build the Windows x64 NSIS installer under `dist/` without publishing |
| `pnpm run check:win` | Compare the packaged source and notices. Also inspect the installer when 7-Zip is available. |

Local builds are unsigned by default. Before distributing binaries, test installation and removal on Windows and include the [third-party notices](THIRD_PARTY_NOTICES.md).

## History and license

This edition follows the entry point, startup flow and fullscreen behavior of the [2023 v1.0.2 release](https://github.com/Yomisana/LBS-Desktop/releases/tag/v1.0.2). It replaces the old window management, IPC bridge, bundled libraries and icons. The optional [recovery guide](docs/recovery.md) describes how to inspect historical packages.

The desktop client and project tools retain the [MIT license](LICENSE) declared in v1.0.2. This project is independent of the game publisher. Game content and trademarks belong to their respective owners.
