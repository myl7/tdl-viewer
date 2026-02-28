import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs/promises";

const DOWNLOADS_DIR = path.join(process.cwd(), "downloads");

const MIME_TYPES: Record<string, string> = {
  // Images
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".bmp": "image/bmp",
  // Video
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".mkv": "video/x-matroska",
  // Audio
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".flac": "audio/flac",
  // Common files
  ".pdf": "application/pdf",
  ".zip": "application/zip",
  ".txt": "text/plain",
};

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await params;
  const fileName = segments.join("/");
  const filePath = path.join(DOWNLOADS_DIR, fileName);

  // Security: prevent directory traversal
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(DOWNLOADS_DIR)) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  // Find the file by unique prefix (channelId_msgId_)
  const prefix = fileName + "_";
  try {
    const files = await fs.readdir(DOWNLOADS_DIR);
    const match = files.find((f) => f.startsWith(prefix));
    if (!match) {
      return new NextResponse("Not Found", { status: 404 });
    }

    const matchPath = path.join(DOWNLOADS_DIR, match);
    const stat = await fs.stat(matchPath);
    if (!stat.isFile()) {
      return new NextResponse("Not Found", { status: 404 });
    }

    const ext = path.extname(match).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    const data = await fs.readFile(matchPath);

    return new NextResponse(data, {
      headers: {
        "Content-Type": contentType,
        "Content-Length": stat.size.toString(),
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new NextResponse("Not Found", { status: 404 });
  }
}
