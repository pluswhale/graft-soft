"use client";

import { useEffect, useState } from "react";

export function useNow(active: boolean, until = 0, intervalMs = 250) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!active && until <= Date.now()) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (!active && t > until) clearInterval(id);
    }, intervalMs);
    return () => clearInterval(id);
  }, [active, until, intervalMs]);
  return now;
}
