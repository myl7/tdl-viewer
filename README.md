# tdl-viewer

Telegram Web-style viewer for browsing multiple tdl chat exports with media playback

## Features

- Multi-channel support with a collapsible sidebar for switching between channels
- Telegram Web-style chat bubble layout with infinite scroll
- Rich text rendering with hyperlink entities and automatic URL detection
- Inline image preview with click-to-zoom
- Video and audio playback with seek support
- File download for non-media attachments
- Per-message Raw JSON inspector

### Supported media

| Type  | Extensions                      |
| ----- | ------------------------------- |
| Image | jpg, jpeg, png, gif, webp, bmp  |
| Video | mp4, webm, mov, mkv             |
| Audio | mp3, m4a, aac, wav, ogg, flac   |
| File  | everything else (download only) |

## Get Started

### 1. Archive a channel

Create an archive with [tgca](https://github.com/myl7/tg-channel-archive), which exports messages and downloads media into a single directory:

```
my_channel/
  export/            one or more "{timestamp}.json" exports
  media/             downloaded attachments
  archive.db         (ignored by the viewer)
  logs/              (ignored by the viewer)
```

### 2. Organize channel data

Place each archive directory under `channels/`:

```
channels/
  my_channel/
    export/
    media/
  another_channel_@someid/
    export/
    media/
```

Directory names follow the format `{channel_name}` or `{channel_name}_@{channel_str_id}`. The `_@{channel_str_id}` suffix is optional and will be displayed in the sidebar when present.

Multiple exports, such as an initial full export plus later incremental deltas, are merged by message id, with the newest export's version of a message winning.

### 3. Run the viewer

```bash
pnpm install
pnpm dev
```

Open http://localhost:3000.

## Config

| Option         | Type            | Default    | Description                                             |
| -------------- | --------------- | ---------- | ------------------------------------------------------- |
| `CHANNELS_DIR` | Environment var | `channels` | Path to the directory containing channel subdirectories |

Attachments are matched by the `{channel_id}_{msg_id}_` prefix, so renamed files (e.g. spaces replaced with underscores by `tdl dl`) are resolved correctly.

## Limitations

- Designed for local offline browsing only; no authentication or access control
- No message editing, replying, searching, or real-time sync

## License

Copyright (C) 2026 Yulong Ming <i@myl.moe>.

Apache License, Version 2.0.
