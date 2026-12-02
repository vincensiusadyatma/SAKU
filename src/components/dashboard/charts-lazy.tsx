"use client";

import dynamic from "next/dynamic";

// Recharts is one of the largest client dependencies. Load it after the page and reserve each chart's height,
// so the layout does not jump when it appears.
export const CashflowChart = dynamic(() => import("./charts").then((m) => m.CashflowChart), {
  ssr: false,
  loading: () => <div className="h-72 w-full" />,
});

export const CategoryDonut = dynamic(() => import("./charts").then((m) => m.CategoryDonut), {
  ssr: false,
  loading: () => <div className="h-56 w-full" />,
});
