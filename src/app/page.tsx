"use client";

import { Suspense, useCallback, useState, useSyncExternalStore } from "react";
import { Box } from "@mui/material";
import { useSearchParams } from "next/navigation";
import { Map } from "@/app/components/map";
import { MapSearch, type MapTarget } from "@/app/components/map-search";

const PREF_EVENT = "bubblymaps:pref-change";

function useStoredBoolean(
  key: string,
  defaultValue: boolean,
): [boolean, (next: boolean) => void] {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      const handler = (e: Event) => {
        if (e instanceof StorageEvent && e.key !== null && e.key !== key) {
          return;
        }
        onStoreChange();
      };
      window.addEventListener("storage", handler);
      window.addEventListener(PREF_EVENT, handler);
      return () => {
        window.removeEventListener("storage", handler);
        window.removeEventListener(PREF_EVENT, handler);
      };
    },
    [key],
  );

  const value = useSyncExternalStore(
    subscribe,
    () => {
      try {
        const stored = window.localStorage.getItem(key);
        return stored === null ? defaultValue : stored === "true";
      } catch {
        return defaultValue;
      }
    },
    () => defaultValue,
  );

  const setValue = useCallback(
    (next: boolean) => {
      try {
        window.localStorage.setItem(key, String(next));
        window.dispatchEvent(new Event(PREF_EVENT));
      } catch {
        // Ignore storage errors (e.g. private browsing quota)
      }
    },
    [key],
  );

  return [value, setValue];
}

function parseBubblerId(raw: string | null): number | null {
  if (!raw) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function syncBubblerIdUrl(id: number | null) {
  const url = new URL(window.location.href);
  if (id === null) {
    url.searchParams.delete("bubblerId");
  } else {
    url.searchParams.set("bubblerId", String(id));
  }
  window.history.replaceState(null, "", url);
}

function HomeContent() {
  const searchParams = useSearchParams();
  const [is3D, setIs3D] = useStoredBoolean("bubblymaps:is3D", true);
  const [showUnapproved, setShowUnapproved] = useStoredBoolean(
    "bubblymaps:showUnapproved",
    false,
  );
  const [target, setTarget] = useState<MapTarget | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(() =>
    parseBubblerId(searchParams.get("bubblerId")),
  );
  const [draftQuery, setDraftQuery] = useState<string | null>(null);

  const handleSelectId = (id: number | null) => {
    setSelectedId(id);
    syncBubblerIdUrl(id);
    if (id !== null) {
      setDraftQuery(null);
    }
  };

  return (
    <Box sx={{ position: "relative", width: "100%", height: "100dvh" }}>
      <MapSearch
        is3D={is3D}
        onToggle3D={setIs3D}
        showUnapproved={showUnapproved}
        onToggleShowUnapproved={setShowUnapproved}
        selectedId={selectedId}
        draftQuery={draftQuery}
        onDraftQueryChange={setDraftQuery}
        onSelectBubbler={(next) => {
          setTarget(next);
          setSelectedId(next.id);
          syncBubblerIdUrl(next.id);
        }}
        onClearAll={() => {
          setSelectedId(null);
          setDraftQuery(null);
          syncBubblerIdUrl(null);
        }}
      />
      <Map
        is3D={is3D}
        showUnapproved={showUnapproved}
        target={target}
        selectedId={selectedId}
        onSelectId={handleSelectId}
      />
    </Box>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<div className="h-dvh w-full" />}>
      <HomeContent />
    </Suspense>
  );
}
