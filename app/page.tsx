import { ExportData, ChannelData, parseChannelDirName } from "@/lib/tdl";
import { ClientPage } from "./client-page";

export default async function Home() {
    const fs = await import("fs/promises");
    const path = await import("path");

    const channelsDir = path.join(process.cwd(), process.env.CHANNELS_DIR || "channels");

    let channels: ChannelData[] = [];
    try {
        const entries = await fs.readdir(channelsDir, { withFileTypes: true });
        const dirs = entries.filter((e) => e.isDirectory());

        const results = await Promise.all(
            dirs.map(async (dir) => {
                const jsonPath = path.join(channelsDir, dir.name, "tdl-export.json");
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
                        messageCount: data.messages.length,
                        data,
                    } as ChannelData;
                } catch {
                    return null;
                }
            }),
        );

        channels = results.filter((c): c is ChannelData => c !== null);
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
