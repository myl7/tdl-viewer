"use client";

import { useRef, useState, useEffect, useCallback, useMemo, Fragment } from "react";
import { ChannelData, ChannelMeta, ViewMessage, processMessages, formatDateGroup } from "@/lib/tdl";
import { MessageBubble } from "./components/message-bubble";
import { Sidebar } from "./components/sidebar";

const BATCH_SIZE = 50;

interface ClientPageProps {
    channels: ChannelData[];
}

export function ClientPage({ channels }: ClientPageProps) {
    const [selectedChannelId, setSelectedChannelId] = useState(channels[0].channelId);
    const [sidebarOpen, setSidebarOpen] = useState(true);

    const selectedChannel = useMemo(
        () => channels.find((c) => c.channelId === selectedChannelId) ?? channels[0],
        [channels, selectedChannelId],
    );

    const channelMetas: ChannelMeta[] = useMemo(
        () =>
            channels.map((c) => ({
                dirName: c.dirName,
                channelName: c.channelName,
                channelStrId: c.channelStrId,
                channelId: c.channelId,
                messageCount: c.messageCount,
            })),
        [channels],
    );

    // Process all messages once per channel switch
    const allMessages = useMemo(
        () => processMessages(selectedChannel.data, selectedChannel.dirName),
        [selectedChannel],
    );
    const totalCount = allMessages.length;

    const [loadedCount, setLoadedCount] = useState(() => Math.min(BATCH_SIZE, totalCount));

    // Reset loaded count when switching channels
    useEffect(() => {
        setLoadedCount(Math.min(BATCH_SIZE, totalCount));
    }, [selectedChannel.channelId, totalCount]);

    const visibleMessages = useMemo(() => {
        const start = Math.max(0, totalCount - loadedCount);
        return allMessages.slice(start);
    }, [allMessages, totalCount, loadedCount]);

    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const sentinelRef = useRef<HTMLDivElement>(null);
    const isLoadingRef = useRef(false);
    const prevScrollHeightRef = useRef(0);

    const hasMore = loadedCount < totalCount;

    const loadMore = useCallback(() => {
        if (isLoadingRef.current || !hasMore) return;
        isLoadingRef.current = true;

        const container = scrollContainerRef.current;
        if (container) {
            prevScrollHeightRef.current = container.scrollHeight;
        }

        setLoadedCount((prev) => Math.min(prev + BATCH_SIZE, totalCount));
    }, [hasMore, totalCount]);

    // Restore scroll position after loading older messages
    useEffect(() => {
        const container = scrollContainerRef.current;
        if (container && prevScrollHeightRef.current > 0) {
            const newScrollHeight = container.scrollHeight;
            const diff = newScrollHeight - prevScrollHeightRef.current;
            container.scrollTop += diff;
            prevScrollHeightRef.current = 0;
        }
        isLoadingRef.current = false;
    }, [loadedCount]);

    // Scroll to bottom on initial mount and channel switch
    useEffect(() => {
        requestAnimationFrame(() => {
            const container = scrollContainerRef.current;
            if (container) {
                container.scrollTop = container.scrollHeight;
            }
        });
    }, [selectedChannel.channelId]);

    // IntersectionObserver for the sentinel at the top
    useEffect(() => {
        const sentinel = sentinelRef.current;
        const container = scrollContainerRef.current;
        if (!sentinel || !container) return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting) {
                    loadMore();
                }
            },
            {
                root: container,
                rootMargin: "200px 0px 0px 0px",
                threshold: 0,
            },
        );

        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [loadMore]);

    // Group messages by date
    const groupedMessages = useMemo(() => {
        const groups: { date: string; messages: ViewMessage[] }[] = [];
        let currentDate = "";

        for (const msg of visibleMessages) {
            const dateStr = formatDateGroup(msg.date);
            if (dateStr !== currentDate) {
                currentDate = dateStr;
                groups.push({ date: dateStr, messages: [msg] });
            } else {
                groups[groups.length - 1].messages.push(msg);
            }
        }

        return groups;
    }, [visibleMessages]);

    return (
        <div className="flex h-screen bg-[#8ba0b5]">
            {/* Sidebar */}
            <Sidebar
                channels={channelMetas}
                selectedChannelId={selectedChannelId}
                onSelectChannel={setSelectedChannelId}
                open={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
            />

            {/* Main content */}
            <div className="flex flex-col flex-1 min-w-0">
                {/* Header */}
                <header className="bg-[#517da2] text-white px-4 py-3 shadow-sm flex items-center gap-3 shrink-0 z-10">
                    {/* Menu button (visible when sidebar is closed) */}
                    {!sidebarOpen && (
                        <button
                            onClick={() => setSidebarOpen(true)}
                            className="text-white/80 hover:text-white cursor-pointer shrink-0"
                        >
                            <svg
                                className="w-6 h-6"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M4 6h16M4 12h16M4 18h16"
                                />
                            </svg>
                        </button>
                    )}

                    <div
                        className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-lg shrink-0"
                        style={{
                            backgroundColor: `hsl(${selectedChannel.channelId % 360}, 50%, 55%)`,
                        }}
                    >
                        {selectedChannel.channelName.charAt(0)}
                    </div>
                    <div className="min-w-0">
                        <h1 className="text-lg font-semibold leading-tight truncate">
                            {selectedChannel.channelName}
                        </h1>
                        <p className="text-xs text-blue-100 opacity-80">
                            {totalCount.toLocaleString()} messages
                        </p>
                    </div>
                </header>

                {/* Message list */}
                <div
                    ref={scrollContainerRef}
                    className="flex-1 overflow-y-auto"
                    style={{
                        backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23000000' fill-opacity='0.03'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
                    }}
                >
                    <div className="max-w-3xl mx-auto px-2 sm:px-4 py-4">
                        {/* Sentinel for infinite scroll (top) */}
                        <div ref={sentinelRef} className="h-1" />

                        {hasMore && (
                            <div className="text-center py-3">
                                <span className="text-xs text-white/60 bg-black/10 rounded-full px-3 py-1">
                                    Loading older messages...
                                </span>
                            </div>
                        )}

                        {groupedMessages.map((group) => (
                            <Fragment key={group.date}>
                                <div className="flex justify-center my-3">
                                    <span className="text-xs text-white bg-black/20 rounded-full px-3 py-1 backdrop-blur-sm">
                                        {group.date}
                                    </span>
                                </div>

                                {group.messages.map((msg) => (
                                    <MessageBubble key={msg.msgId} message={msg} />
                                ))}
                            </Fragment>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
