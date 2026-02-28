// ---- Data Types ----

export type ExportMessage = {
  id: number;
  type: "message";
  file?: string;
  date: number;
  text?: string;
};

export type ExportData = {
  id: number;
  messages: ExportMessage[];
};

export type MediaKind = "image" | "video" | "audio" | "file" | "none";

export type ViewMessage = {
  channelId: number;
  msgId: number;
  date: number;
  timeText: string;
  text?: string;
  originalFileName?: string;
  storageFileName?: string;
  fileUrl?: string;
  mediaKind: MediaKind;
  downloadable: boolean;
};

// ---- Constants ----

const ATTACHMENTS_BASE_PATH = "downloads";

const IMAGE_EXTS = new Set(["jpg", "jpeg", "png", "gif", "webp", "bmp"]);
const VIDEO_EXTS = new Set(["mp4", "webm", "mov", "mkv"]);
const AUDIO_EXTS = new Set(["mp3", "m4a", "aac", "wav", "ogg", "flac"]);

// ---- Helpers ----

export function getMediaKind(fileName: string): MediaKind {
  if (!fileName) return "none";
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (IMAGE_EXTS.has(ext)) return "image";
  if (VIDEO_EXTS.has(ext)) return "video";
  if (AUDIO_EXTS.has(ext)) return "audio";
  return "file";
}

export function formatTime(unixSeconds: number): string {
  const d = new Date(unixSeconds * 1000);
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day} ${hours}:${minutes}`;
}

export function formatDateGroup(unixSeconds: number): string {
  const d = new Date(unixSeconds * 1000);
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}

/**
 * Pre-process raw export messages into ViewMessage objects.
 * Messages are sorted by id ascending (oldest first).
 */
export function processMessages(data: ExportData): ViewMessage[] {
  const channelId = data.id;

  const sorted = [...data.messages]
    .filter((m) => m.type === "message")
    .sort((a, b) => a.id - b.id);

  return sorted.map((msg) => {
    const hasFile = !!msg.file;
    const mediaKind = hasFile ? getMediaKind(msg.file!) : "none";
    const storageFileName = hasFile
      ? `${channelId}_${msg.id}_${msg.file}`
      : undefined;
    const fileUrl = storageFileName
      ? `/${ATTACHMENTS_BASE_PATH}/${encodeURIComponent(storageFileName)}`
      : undefined;

    return {
      channelId,
      msgId: msg.id,
      date: msg.date,
      timeText: formatTime(msg.date),
      text: msg.text || undefined,
      originalFileName: hasFile ? msg.file : undefined,
      storageFileName,
      fileUrl,
      mediaKind,
      downloadable: hasFile,
    };
  });
}

// ---- URL linkify ----

const URL_REGEX =
  /https?:\/\/(?:[^\s<>[\](){}'"，。！？；：、]+)(?<![.,;:!?)}\]'"。，！？；：、])/g;

export function linkifyText(text: string): (string | { url: string })[] {
  const parts: (string | { url: string })[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(URL_REGEX)) {
    const start = match.index!;
    if (start > lastIndex) {
      parts.push(text.slice(lastIndex, start));
    }
    parts.push({ url: match[0] });
    lastIndex = start + match[0].length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}
