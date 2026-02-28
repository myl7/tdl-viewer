# tdl-viewer

Telegram-like viewer for Telegram tdl chat exports and downloaded media

## Features

- **Message browsing** — displays messages in a chat-bubble layout sorted by message ID (newest at bottom)
- **Infinite scroll** — starts with the latest messages; scroll up to load older batches incrementally
- **Text rendering** — preserves newlines; renders hyperlinks from `raw.Entities` (Offset/Length/URL), with automatic URL detection (linkify) for remaining text
- **Image preview** — inline thumbnails with click-to-zoom (powered by `react-medium-image-zoom`); close via backdrop click or `Esc`
- **Video & audio playback** — native `<video>` / `<audio>` controls with full seek support (HTTP Range requests)
- **Other files** — download link for non-media attachments
- **Message metadata** — each bubble shows formatted timestamp, message ID (`#id`), and a "Raw" button to inspect the raw JSON

### Supported media formats

| Type  | Extensions                      |
| ----- | ------------------------------- |
| Image | jpg, jpeg, png, gif, webp, bmp  |
| Video | mp4, webm, mov, mkv             |
| Audio | mp3, m4a, aac, wav, ogg, flac   |
| File  | everything else (download only) |

## Getting started

### 1. Export messages

Export messages from a target chat/channel (`CHAT` can be username, link, or ID):

```bash
tdl chat export -c CHAT --all --with-content --raw -o tdl-export.json
```

> `tdl chat export` by default exports media messages only. The flags `--all --with-content --raw` include non-media messages, text content, and raw entities needed by this viewer.

### 2. Download attachments

```bash
tdl dl -f tdl-export.json -d downloads
```

### 3. Place files in project root

- `tdl-export.json` → project root
- Downloaded media → `downloads/`

> Attachments are resolved by `{channel_id}_{msg_id}_` prefix, not exact filename. This handles cases where `tdl dl` renames files (e.g. replacing spaces with underscores).

### 4. Run the viewer

```bash
pnpm install
pnpm dev
```

Open http://localhost:3000.

## Project structure

```
tdl-export.json          # chat export metadata (place here)
downloads/               # downloaded attachment files (place here)
app/
  page.tsx               # server entry — loads JSON
  client-page.tsx        # client-side infinite scroll & rendering
  components/
    message-bubble.tsx   # single message bubble component
  downloads/
    [...path]/route.ts   # attachment streaming route (Range support)
lib/
  tdl.ts                 # JSON parsing, message transform, media type detection
```

## Limitations

- Designed for **local offline browsing** only — no authentication or access control
- Single channel per deployment (one `tdl-export.json` at a time)
- No message editing, replying, searching, or real-time sync
