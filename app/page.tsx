import path from "path";
import fs from "fs/promises";
import { ExportData, ChannelMeta, parseChannelDirName } from "@/lib/tdl";
import { CHANNELS_DIR } from "@/lib/server";
import { ClientPage } from "./client-page";

export default async function Home() {

    let channels: ChannelMeta[] = [];
    try {
        const entries = await fs.readdir(CHANNELS_DIR, { withFileTypes: true });
        const dirs = entries.filter((e) => e.isDirectory());

        const results = await Promise.all(
            dirs.map(async (dir) => {
                const jsonPath = path.join(CHANNELS_DIR, dir.name, "tdl-export.json");
                try {
                    const raw = await fs.readFile(jsonPath, "utf-8");
                    const data = JSON.parse(raw) as ExportData;
                    if (!data || !data.messages) return null;
                    const { channelName, channelStrId } = parseChannelDirName(dir.name);
                    return {
                        dirName: dir.name,
                        channelName,
                        channelStrId,
                        channelId: data.id,
                        messageCount: data.messages.filter((m) => m.type === "message").length,
                    } as ChannelMeta;
                } catch {
                    return null;
                }
            }),
        );

        channels = results.filter((c): c is ChannelMeta => c !== null);
        channels.sort((a, b) => a.channelName.localeCompare(b.channelName));
    } catch {
        // channels dir missing or unreadable
    }

    if (channels.length === 0) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[#eee]">
                <p className="text-gray-500 text-lg">
                    No channels found. Place channel directories in{" "}
                    <code className="bg-gray-200 px-1 rounded">
                        {process.env.CHANNELS_DIR || "channels"}/
                    </code>
                </p>
            </div>
        );
    }

    return <ClientPage channels={channels} />;
}
