import path from "path";
import fs from "fs/promises";
import type { ExportData, ExportMessage } from "@/lib/tdl";

export const CHANNELS_DIR = path.join(process.cwd(), process.env.CHANNELS_DIR || "channels");

export function isWithinDir(base: string, target: string): boolean {
    return path.resolve(target).startsWith(path.resolve(base));
}

// ---- tgca archive layout ----
//
// A channel directory is a tgca archive: an "export/" dir holding one or more
// timestamped exports ("<YYYYMMDD-HHMMSS>.json") plus a "media/" dir whose files
// follow tdl's "<channelId>_<msgId>_<name>" template. The archive.db and logs/
// entries a tgca archive also contains are ignored.

// tgca names each export "<YYYYMMDD-HHMMSS>.json"; this pattern also excludes the
// transient "batch.json" and our own "meta.json" from the export set.
const TGCA_STAMP_RE = /^\d{8}-\d{6}\.json$/;

/** Media directory for a channel. */
export function mediaDir(channelDir: string): string {
    return path.join(channelDir, "media");
}

/**
 * Export JSON files for a channel, oldest first (so a later file's version of a
 * message wins when merged). Returns [] when the directory is not a tgca archive.
 */
async function resolveExportFiles(channelDir: string): Promise<string[]> {
    const exportDir = path.join(channelDir, "export");
    let names: string[];
    try {
        names = await fs.readdir(exportDir);
    } catch {
        return [];
    }
    // stamp names sort lexically in chronological order
    return names
        .filter((n) => TGCA_STAMP_RE.test(n))
        .sort()
        .map((n) => path.join(exportDir, n));
}

/** Signature of the export set; changes whenever any export file changes. */
async function exportSignature(files: string[]): Promise<string> {
    const parts = await Promise.all(
        files.map(async (f) => {
            const s = await fs.stat(f);
            return `${path.basename(f)}:${s.mtimeMs}:${s.size}`;
        }),
    );
    return parts.join("|");
}

// In-memory cache: parsed, merged, pre-sorted messages per channel directory.
// Invalidated when the export signature changes.
type CachedMessages = {
    signature: string;
    channelId: number;
    sorted: ExportMessage[]; // filtered to type "message", sorted descending by id
};
const messageCache = new Map<string, CachedMessages>();

/**
 * Read a channel's messages, merging every export file (a tgca archive may hold
 * a full export plus incremental deltas) and de-duplicating by message id, with
 * the newest file's version of a message winning. Sorted descending by id.
 */
export async function readMergedMessages(
    channelDir: string,
): Promise<{ channelId: number; sorted: ExportMessage[] }> {
    const files = await resolveExportFiles(channelDir);
    if (files.length === 0) throw new Error("no export files");

    const signature = await exportSignature(files);
    const cached = messageCache.get(channelDir);
    if (cached && cached.signature === signature) {
        return { channelId: cached.channelId, sorted: cached.sorted };
    }

    const byId = new Map<number, ExportMessage>();
    let channelId = 0;
    for (const file of files) {
        // oldest -> newest, so a later set() overrides an earlier message version
        const raw = await fs.readFile(file, "utf-8");
        const data = JSON.parse(raw) as ExportData;
        if (!data?.messages) continue;
        if (data.id) channelId = data.id;
        for (const m of data.messages) {
            if (m.type !== "message") continue;
            byId.set(m.id, m);
        }
    }

    const sorted = [...byId.values()].sort((a, b) => b.id - a.id);
    messageCache.set(channelDir, { signature, channelId, sorted });
    return { channelId, sorted };
}

// Cached metadata stored in meta.json inside the channel directory.
type CachedMeta = {
    id: number;
    messageCount: number;
    signature: string;
};

/**
 * Read channel metadata (id, message count) without re-parsing on every request.
 * Caches results in a meta.json file; regenerates when the export set changes.
 */
export async function getChannelMeta(channelDir: string): Promise<{ id: number; messageCount: number } | null> {
    const files = await resolveExportFiles(channelDir);
    if (files.length === 0) return null;

    const signature = await exportSignature(files);
    const metaPath = path.join(channelDir, "meta.json");

    // Try cached meta first
    try {
        const meta = JSON.parse(await fs.readFile(metaPath, "utf-8")) as CachedMeta;
        if (meta.signature === signature) {
            return { id: meta.id, messageCount: meta.messageCount };
        }
    } catch {
        // meta.json missing or corrupt, fall through to regenerate
    }

    // Full parse required (also warms the in-memory message cache)
    let channelId: number;
    let sorted: ExportMessage[];
    try {
        ({ channelId, sorted } = await readMergedMessages(channelDir));
    } catch {
        return null;
    }
    const result = { id: channelId, messageCount: sorted.length };

    // Write cache (best effort, don't block on failure)
    try {
        await fs.writeFile(metaPath, JSON.stringify({ ...result, signature } satisfies CachedMeta));
    } catch {
        // read-only fs or permissions issue, ignore
    }

    return result;
}
