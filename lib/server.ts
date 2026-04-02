import path from "path";
import fs from "fs/promises";
import type { ExportData } from "@/lib/tdl";

export const CHANNELS_DIR = path.join(process.cwd(), process.env.CHANNELS_DIR || "channels");

export function isWithinDir(base: string, target: string): boolean {
    return path.resolve(target).startsWith(path.resolve(base));
}

// Cached metadata stored in meta.json alongside tdl-export.json
type CachedMeta = {
    id: number;
    messageCount: number;
    exportMtimeMs: number;
};

/**
 * Read channel metadata without parsing the full export JSON.
 * Caches results in a meta.json file; regenerates when the export file changes.
 */
export async function getChannelMeta(channelDir: string): Promise<{ id: number; messageCount: number } | null> {
    const jsonPath = path.join(channelDir, "tdl-export.json");
    const metaPath = path.join(channelDir, "meta.json");

    try {
        const exportStat = await fs.stat(jsonPath);

        // Try cached meta first
        try {
            const metaRaw = await fs.readFile(metaPath, "utf-8");
            const meta = JSON.parse(metaRaw) as CachedMeta;
            if (meta.exportMtimeMs === exportStat.mtimeMs) {
                return { id: meta.id, messageCount: meta.messageCount };
            }
        } catch {
            // meta.json missing or corrupt, fall through to regenerate
        }

        // Full parse required
        const raw = await fs.readFile(jsonPath, "utf-8");
        const data = JSON.parse(raw) as ExportData;
        if (!data?.messages) return null;

        const messageCount = data.messages.filter((m) => m.type === "message").length;
        const result = { id: data.id, messageCount };

        // Write cache (best effort, don't block on failure)
        try {
            const cacheData: CachedMeta = { ...result, exportMtimeMs: exportStat.mtimeMs };
            await fs.writeFile(metaPath, JSON.stringify(cacheData));
        } catch {
            // read-only fs or permissions issue, ignore
        }

        return result;
    } catch {
        return null;
    }
}
