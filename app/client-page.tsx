"use client";

import { useRef, useState, useEffect, useCallback, useMemo, Fragment } from "react";
import { ExportData, ViewMessage, processMessages, formatDateGroup } from "@/lib/tdl";
import { MessageBubble } from "./components/message-bubble";

const BATCH_SIZE = 50;

interface ClientPageProps {
    rawData: ExportData;
}

export function ClientPage({ rawData }: ClientPageProps) {
    // Process all messages once (sorted by id ascending = oldest first)
    const allMessages = useMemo(() => processMessages(rawData), [rawData]);
    const totalCount = allMessages.length;

    // We show messages from the end. `loadedCount` tracks how many are loaded.
    const [loadedCount, setLoadedCount] = useState(() => Math.min(BATCH_SIZE, totalCount));

    // The messages currently visible (slice from the end of allMessages)
    const visibleMessages = useMemo(() => {
        const start = Math.max(0, totalCount - loadedCount);
        return allMessages.slice(start);
    }, [allMessages, totalCount, loadedCount]);

    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const sentinelRef = useRef<HTMLDivElement>(null);
    const isLoadingRef = useRef(false);
    const prevScrollHeightRef = useRef(0);

    const hasMore = loadedCount < totalCount;

    // Load more (older) messages
    const loadMore = useCallback(() => {
        if (isLoadingRef.current || !hasMore) return;
        isLoadingRef.current = true;

        // Save scroll height before adding content
        const container = scrollContainerRef.current;
        if (container) {
            prevScrollHeightRef.current = container.scrollHeight;
        }

        setLoadedCount((prev) => Math.min(prev + BATCH_SIZE, totalCount));
    }, [hasMore, totalCount]);

    // After loadedCount changes, restore scroll position so content doesn't jump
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

    // Scroll to bottom on initial mount
    useEffect(() => {
        const container = scrollContainerRef.current;
        if (container) {
            container.scrollTop = container.scrollHeight;
        }
    }, []);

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

    // Group messages by date for date separators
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
        <div className="flex flex-col h-screen bg-[#8ba0b5]">
            {/* Header */}
            <header className="bg-[#517da2] text-white px-4 py-3 shadow-sm flex items-center justify-between flex-shrink-0 z-10">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#6eaad8] flex items-center justify-center text-white font-bold text-lg">
                        {String(rawData.id).charAt(0)}
                    </div>
                    <div>
                        <h1 className="text-lg font-semibold leading-tight">
                            Channel {rawData.id}
                        </h1>
                        <p className="text-xs text-blue-100 opacity-80">
                            {totalCount.toLocaleString()} messages
                        </p>
                    </div>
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
                                Loading older messages…
                            </span>
                        </div>
                    )}

                    {groupedMessages.map((group) => (
                        <Fragment key={group.date}>
                            {/* Date separator */}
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
    );
}
