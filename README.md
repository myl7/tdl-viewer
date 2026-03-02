# tdl-viewer

Telegram-like viewer for tdl chat exports and downloaded media

## Features

- **Message browsing** — Telegram Web-style chat bubble layout, sorted by message ID with newest at the bottom
- **Infinite scroll** — starts from the latest messages; scroll up to load older batches incrementally
- **Rich text** — preserves newlines, renders hyperlinks from export entities, with automatic URL detection for remaining text
- **Image preview** — inline thumbnails with click-to-zoom modal; close via backdrop click or `Esc`
- **Video & audio playback** — native player controls with full seek support
- **File download** — download link for non-media attachments
- **Message metadata** — each bubble shows timestamp, message ID, and a Raw button to inspect the original JSON

### Supported media

| Type  | Extensions                      |
| ----- | ------------------------------- |
| Image | jpg, jpeg, png, gif, webp, bmp  |
| Video | mp4, webm, mov, mkv             |
| Audio | mp3, m4a, aac, wav, ogg, flac   |
| File  | everything else (download only) |

## Get Started

### 1. Export messages

Export messages from a target chat or channel (`CHAT` can be a username, link, or ID):

```bash
tdl chat export -c CHAT --all --with-content --raw -o tdl-export.json
```

> The flags `--all --with-content --raw` include non-media messages, text content, and raw entities needed by the viewer.

### 2. Download attachments

```bash
tdl dl -f tdl-export.json -d downloads
```

### 3. Place files in the project root

- `tdl-export.json` -- project root
- Downloaded media -- `downloads/`

### 4. Run the viewer

```bash
pnpm install
pnpm dev
```

Open http://localhost:3000.

## Config

There are no configuration files. All data paths are fixed by convention:

| Path              | Description                        |
| ----------------- | ---------------------------------- |
| `tdl-export.json` | Chat export produced by `tdl`      |
| `downloads/`      | Attachments downloaded by `tdl dl` |

Attachments are matched by the `{channel_id}_{msg_id}_` prefix, so renamed files (e.g. spaces replaced with underscores by `tdl dl`) are still resolved correctly.

## Limitations

- Designed for **local offline browsing** only -- no authentication or access control
- Single channel per deployment (one `tdl-export.json` at a time)
- No message editing, replying, searching, or real-time sync

## License

Copyright (C) 2026 Yulong Ming <i@myl.moe>.

Apache License, Version 2.0.
