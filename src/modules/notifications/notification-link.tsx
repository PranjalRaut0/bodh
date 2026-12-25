"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { markRead } from "./actions";

/** An ordinary link that also marks its notification as read on the way out. */
export function NotificationLink({ notification, unread, ...props }: ComponentProps<typeof Link> & { notification: number; unread: boolean }) {
  return <Link {...props} onClick={unread ? () => void markRead(notification) : undefined} />;
}
