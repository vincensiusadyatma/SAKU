"use client";

import { useLinkStatus } from "next/link";
import type { ReactNode } from "react";

/** Text of a <Link> that only changes the query, such as ?page=2. loading.tsx does not show for those, so the text does. */
export function LinkLabel({ children }: { children: ReactNode }) {
  return useLinkStatus().pending ? "Memuat…" : children;
}
