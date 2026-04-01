import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs/promises";
import type { ExportData, MessagesResponse } from "@/lib/tdl";
import { CHANNELS_DIR, isWithinDir } from "@/lib/server";
const DEFAULT_LIMIT = 100;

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

    let data: ExportData;
    try {
        const raw = await fs.readFile(jsonPath, "utf-8");
        data = JSON.parse(raw) as ExportData;
    } catch {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    if (!data || !data.messages) {
        return NextResponse.json({ error: "Invalid data" }, { status: 500 });
    }

    const url = request.nextUrl;
    const beforeParam = url.searchParams.get("before");
    const limitParam = url.searchParams.get("limit");
    const limit = limitParam ? Math.max(1, Math.min(1000, parseInt(limitParam, 10) || DEFAULT_LIMIT)) : DEFAULT_LIMIT;

    // Sort all messages by id descending (newest first)
    const allMessages = [...data.messages]
        .filter((m) => m.type === "message")
        .sort((a, b) => b.id - a.id);

    // Apply cursor filter
    let filtered = allMessages;
    if (beforeParam) {
        const beforeId = parseInt(beforeParam, 10);
        if (!isNaN(beforeId)) {
            filtered = allMessages.filter((m) => m.id < beforeId);
        }
    }

    // Take `limit` items (these are the newest `limit` messages from filtered set)
    const chunk = filtered.slice(0, limit);

    // Check if there are older messages beyond this chunk
    const hasMore = filtered.length > limit;

    // Reverse to ascending order for the response
    chunk.reverse();

    const oldestId = chunk.length > 0 ? chunk[0].id : null;

    const response: MessagesResponse = {
        channelId: data.id,
        messages: chunk,
        hasMore,
        oldestId,
    };

    return NextResponse.json(response);
}
