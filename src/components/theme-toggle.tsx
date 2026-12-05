"use client";

import { useEffect, useState } from "react";
import { SwitchRow } from "@/components/switch-row";

const STORAGE_KEY = "saku-theme";

/** Dark mode switch. The "dark" class on <html> is set in layout.tsx before first paint. */
export function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  function change(next: boolean) {
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem(STORAGE_KEY, next ? "dark" : "light");
    setDark(next);
  }

  return <SwitchRow label="Mode gelap" description="Tampilan gelap untuk layar yang redup." checked={dark} onChange={change} />;
}
