import path from "path";

export const CHANNELS_DIR = path.join(process.cwd(), process.env.CHANNELS_DIR || "channels");

export function isWithinDir(base: string, target: string): boolean {
    return path.resolve(target).startsWith(path.resolve(base));
}
