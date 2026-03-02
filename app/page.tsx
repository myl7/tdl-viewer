import { ExportData } from "@/lib/tdl";
import { ClientPage } from "./client-page";

export default async function Home() {
    // Load the JSON at build / request time on the server
    const fs = await import("fs/promises");
    const path = await import("path");
    const filePath = path.join(process.cwd(), "tdl-export.json");

    let data: ExportData | null = null;
    try {
        const raw = await fs.readFile(filePath, "utf-8");
        data = JSON.parse(raw) as ExportData;
    } catch {
        // file missing or invalid
    }

    if (!data || !data.messages || data.messages.length === 0) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[#eee]">
                <p className="text-gray-500 text-lg">
                    No messages found. Place a valid{" "}
                    <code className="bg-gray-200 px-1 rounded">tdl-export.json</code> in the project
                    root.
                </p>
            </div>
        );
    }

    return <ClientPage rawData={data} />;
}
