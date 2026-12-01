"use client";

import { useEffect } from "react";
import { initPwaListeners } from "@/lib/pwaInstall";

/**
 * Registers the service worker and captures `beforeinstallprompt` from the
 * very first page load so the install button works immediately in `/dashboard/me`.
 */
export function PwaRegistrar() {
  useEffect(() => {
    initPwaListeners();
  }, []);

  return null;
}
