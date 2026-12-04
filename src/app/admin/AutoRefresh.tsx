"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

/** Re-fetches the admin page's server data every few seconds while the tab is visible. */
export default function AutoRefresh({ seconds = 10 }: { seconds?: number }) {
  const router = useRouter();
  const [on, setOn] = useState(true);
  const [time, setTime] = useState("");
  useEffect(() => {
    setTime(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
    if (!on) return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") {
        router.refresh();
        setTime(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
      }
    }, seconds * 1000);
    return () => clearInterval(id);
  }, [on, seconds, router]);
  return (
    <button type="button" onClick={() => setOn(!on)}
      className="flex min-h-11 items-center gap-2 rounded-full border border-silver/30 px-3 text-sm text-silver">
      <span className={`h-2.5 w-2.5 rounded-full ${on ? "animate-pulse bg-emerald-400" : "bg-silver/40"}`} />
      {on ? `Live · ${time}` : "Paused – tap to resume"}
    </button>
  );
}
