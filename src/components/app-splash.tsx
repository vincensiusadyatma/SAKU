"use client";

import { useEffect, useState } from "react";
import { LoadingScreen } from "./loading-screen";

const SPLASH_MS = 800;

/** Shown when the app opens. Mounted in the root layout, so route changes do not show it again. */
export function AppSplash() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), SPLASH_MS);
    return () => clearTimeout(timer);
  }, []);

  return <LoadingScreen visible={visible} />;
}
