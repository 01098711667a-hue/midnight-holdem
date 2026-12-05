# Instructions for AI coding tools

This repository is a browser game published on a static game hosting platform. Keep these rules when you change it.

## How the game is served

- The platform serves the files in the served folder without changing them. It does not build, install packages or run a server.
- Only file types a browser game uses are published. Programs, installers, scripts and archives (`.exe`, `.msi`, `.bat`, `.sh`, `.py`, `.jar`, `.zip`, `.7z` …) and files whose names start with a dot are skipped, so the game must not load them. Files without an extension (`LICENSE`) are published. The full list is in the platform's docs, Project setup → File types.
- An `<iframe>` inside the game can open the game's own HTML pages only. Show images and videos with `<img>` and `<video>`, not by opening them in a frame.
  If you add a build step, commit the built files and set the served folder to the build output.
- The served folder must contain `index.html`. Here the served folder is `game/`.
- Every published file in `game/` counts toward the limits below. Keep only files the game loads at run time there, and delete assets the game no longer uses. Source art, screenshots, notes and tools go outside `game/`; the cover image and preview video for the game's page go in `media/`.
- Load the game's files with relative paths such as `assets/hero.png` (`/assets/hero.png` also works). Do not load them with a full URL: each version has its own address, and files are served only to the game at that address. Other websites, other games, and older versions loading the latest version's address are refused.
- Do not re-download the same files in a loop. A game that requests its files thousands of times a minute is refused for up to a minute.
- The game runs inside an iframe on its own isolated address:
  - It cannot read the main site's cookies or call the main site's API.
  - Opening the game address directly sends the player to the game page on the main site.
  - Pop-ups, form submissions and navigating the top page are blocked. `alert()`, `confirm()` and `prompt()` work.
  - `localStorage` and IndexedDB work and are kept per game.
- Calls from the game to outside servers are not blocked. Never put secret keys (admin keys, payment keys) in the code:
  the repository is public. Use only keys that are meant to be public in a browser.
- Threads are not supported: no `SharedArrayBuffer`, no multi-threaded engine exports. Export engines in single-threaded mode.
- Pre-compressed files ending in `.br` or `.gz` are served with the matching `Content-Encoding`;
  their type comes from the extension before it (`game.wasm.br` is served as WebAssembly). A `.br`/`.gz` file is published only when the type before it is on the list.

## Limits

These are the defaults when this template was written. The platform's docs (Project setup page) have the current values.

- Served folder: at most 100 MB and 500 files per version.
- Repository download: at most 200 MB compressed and 500 MB extracted. Keep large source assets out of the branch you deploy.
- A single file must be under 100 MB (GitHub does not accept larger files without Git LFS, and the platform does not support LFS).
- Storage per creator: 1024 MB across all playable versions.
- Only the latest 3 versions of a game stay playable. Older versions are archived.

## Recipe

Record the prompts you use in `RECIPE.md` as you work: what you asked for, and which tool and model you used.
Add new prompts at the end rather than rewriting earlier ones.
A deploy fills the recipe field with it when it has changed since the last deploy, so others can see how the game was made.
Each version keeps its own recipe, and the game page can show what changed between versions.
