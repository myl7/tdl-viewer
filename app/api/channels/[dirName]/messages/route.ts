import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs/promises";
import type { ExportData, ExportMessage, MessagesResponse } from "@/lib/tdl";
import { CHANNELS_DIR, isWithinDir } from "@/lib/server";

const DEFAULT_LIMIT = 100;

// In-memory cache: parsed + pre-sorted messages per channel file.
// Invalidated when file mtime changes.
type CachedMessages = {
    mtimeMs: number;
    channelId: number;
    sorted: ExportMessage[]; // filtered to type "message", sorted descending by id
};
const messageCache = new Map<string, CachedMessages>();

async function getSortedMessages(jsonPath: string): Promise<{ channelId: number; sorted: ExportMessage[] }> {
    const stat = await fs.stat(jsonPath);
    const cached = messageCache.get(jsonPath);
    if (cached && cached.mtimeMs === stat.mtimeMs) {
        return { channelId: cached.channelId, sorted: cached.sorted };
    }

    const raw = await fs.readFile(jsonPath, "utf-8");
    const data = JSON.parse(raw) as ExportData;
    if (!data?.messages) throw new Error("Invalid data");

    const sorted = data.messages
        .filter((m) => m.type === "message")
        .sort((a, b) => b.id - a.id);

    messageCache.set(jsonPath, { mtimeMs: stat.mtimeMs, channelId: data.id, sorted });
    return { channelId: data.id, sorted };
}

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ dirName: string }> },
) {
    const { dirName } = await params;
    const channelDirName = decodeURIComponent(dirName);

    const channelPath = path.join(CHANNELS_DIR, channelDirName);
    if (!isWithinDir(CHANNELS_DIR, channelPath)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const jsonPath = path.join(channelPath, "tdl-export.json");

    let channelId: number;
    let sorted: ExportMessage[];
    try {
        ({ channelId, sorted } = await getSortedMessages(jsonPath));
    } catch {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const url = request.nextUrl;
    const beforeParam = url.searchParams.get("before");
    const limitParam = url.searchParams.get("limit");
    const limit = limitParam ? Math.max(1, Math.min(1000, parseInt(limitParam, 10) || DEFAULT_LIMIT)) : DEFAULT_LIMIT;

    // Apply cursor: find first message with id < beforeId
    let startIdx = 0;
    if (beforeParam) {
        const beforeId = parseInt(beforeParam, 10);
        if (!isNaN(beforeId)) {
            startIdx = sorted.findIndex((m) => m.id < beforeId);
            if (startIdx === -1) {
                return NextResponse.json({
                    channelId,
                    messages: [],
                    hasMore: false,
                    oldestId: null,
                } satisfies MessagesResponse);
            }
        }
    }

    const chunk = sorted.slice(startIdx, startIdx + limit);
    const hasMore = startIdx + limit < sorted.length;

    // Reverse to ascending order for the response
    chunk.reverse();

    const oldestId = chunk.length > 0 ? chunk[0].id : null;

    const response: MessagesResponse = {
        channelId,
        messages: chunk,
        hasMore,
        oldestId,
    };

    return NextResponse.json(response);
}
