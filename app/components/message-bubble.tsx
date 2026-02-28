"use client";

import { ViewMessage, linkifyText } from "@/lib/tdl";

interface MessageBubbleProps {
  message: ViewMessage;
}

function TextContent({ text }: { text: string }) {
  const parts = linkifyText(text);

  return (
    <div className="whitespace-pre-wrap wrap-break-word text-sm leading-relaxed text-black">
      {parts.map((part, i) =>
        typeof part === "string" ? (
          <span key={i}>{part}</span>
        ) : (
          <a
            key={i}
            href={part.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#3390ec] hover:underline"
          >
            {part.url}
          </a>
        )
      )}
    </div>
  );
}

function MediaContent({ message }: { message: ViewMessage }) {
  if (!message.fileUrl || message.mediaKind === "none") return null;

  switch (message.mediaKind) {
    case "image":
      return (
        <a
          href={message.fileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="block mt-1"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={message.fileUrl}
            alt={message.originalFileName || "image"}
            className="max-w-full max-h-100 rounded-lg object-contain cursor-pointer"
            loading="lazy"
          />
        </a>
      );
    case "video":
      return (
        <video
          src={message.fileUrl}
          controls
          preload="metadata"
          className="max-w-full max-h-100 rounded-lg mt-1"
        >
          Your browser does not support video playback.
        </video>
      );
    case "audio":
      return (
        <div className="mt-2 flex items-center gap-2 bg-[#f0f4f8] rounded-lg p-2">
          <div className="w-10 h-10 rounded-full bg-[#3390ec] flex items-center justify-center shrink-0">
            <svg
              className="w-5 h-5 text-white"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z" />
            </svg>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-gray-500 truncate">
              {message.originalFileName}
            </p>
            <audio
              src={message.fileUrl}
              controls
              preload="metadata"
              className="w-full h-8 mt-1"
            />
          </div>
        </div>
      );
    case "file":
      return (
        <a
          href={message.fileUrl}
          download={message.originalFileName}
          className="mt-2 flex items-center gap-3 bg-[#f0f4f8] hover:bg-[#e4eaf0] transition-colors rounded-lg p-3 group"
        >
          <div className="w-10 h-10 rounded-lg bg-[#3390ec] flex items-center justify-center shrink-0">
            <svg
              className="w-5 h-5 text-white"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-[#3390ec] group-hover:underline truncate">
              {message.originalFileName}
            </p>
            <p className="text-xs text-gray-400">Download file</p>
          </div>
        </a>
      );
    default:
      return null;
  }
}

export function MessageBubble({ message }: MessageBubbleProps) {
  const hasText = !!message.text;
  const hasMedia = message.mediaKind !== "none" && !!message.fileUrl;
  const isMediaOnly = hasMedia && !hasText;

  return (
    <div className="flex mb-1 px-1">
      <div
        className={`relative max-w-[85%] sm:max-w-[65%] rounded-xl shadow-sm ${
          isMediaOnly && message.mediaKind === "image"
            ? "bg-transparent overflow-hidden"
            : "bg-white px-3 py-1.5"
        }`}
      >
        {/* Text */}
        {hasText && <TextContent text={message.text!} />}

        {/* Media / File */}
        {hasMedia && <MediaContent message={message} />}

        {/* Time stamp */}
        <div
          className={`flex justify-end mt-0.5 ${
            isMediaOnly && message.mediaKind === "image"
              ? "absolute bottom-2 right-2"
              : ""
          }`}
        >
          <span
            className={`text-[11px] ${
              isMediaOnly && message.mediaKind === "image"
                ? "text-white bg-black/40 rounded px-1.5 py-0.5"
                : "text-gray-400"
            }`}
          >
            {message.timeText}
          </span>
        </div>
      </div>
    </div>
  );
}
