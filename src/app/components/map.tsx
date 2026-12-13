"use client";

import "@maptiler/sdk/dist/maptiler-sdk.css";

import { useEffect, useRef, useState } from "react";
import * as maptilersdk from "@maptiler/sdk";
import { Box, LinearProgress, Paper, Typography } from "@mui/material";
import { useColorScheme } from "@mui/material/styles";
import { skipToken, useQuery } from "@tanstack/react-query";

import { BubblerDetailCard } from "@/app/components/bubbler-detail-card";
import type { MapTarget } from "@/app/components/map-search";
import {
  addBubblerLayers,
  BUBBLER_SOURCE_ID,
  type BubblerFeatureCollection,
  type BubblerPoint,
  CLUSTER_LAYER_ID,
  getMapStyle,
  getViewportBounds,
  POINT_LAYER_ID,
  setSelectedBubblerFilter,
  toFeatureCollection,
  updateBubblerData,
  type ViewportBounds,
} from "@/app/components/map-layers";
import { env } from "@/env";
import { useTRPC } from "@/trpc/client";

const MIN_FETCH_ZOOM = 7;

interface MapProps {
  is3D?: boolean;
  showUnapproved?: boolean;
  target?: MapTarget | null;
  selectedId: number | null;
  onSelectId: (id: number | null) => void;
}

export function Map({
  is3D = true,
  showUnapproved = false,
  target = null,
  selectedId,
  onSelectId,
}: MapProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<maptilersdk.Map | null>(null);
  const appliedDarkRef = useRef<boolean | null>(null);
  const { mode, systemMode } = useColorScheme();
  const t = useTRPC();

  const isDark = (mode === "system" ? systemMode : mode) === "dark";

  const [bounds, setBounds] = useState<ViewportBounds | null>(null);
  const [zoomedOut, setZoomedOut] = useState(false);
  const [mapReady, setMapReady] = useState(false);

  const bubblerCacheRef = useRef<Record<number, BubblerPoint>>({});
  const prevShowUnapprovedRef = useRef(showUnapproved);
  const onSelectIdRef = useRef(onSelectId);

  const { data: latestBubblers, isFetching } = useQuery(
    t.bubbler.list.queryOptions(
      bounds ? { ...bounds, showUnapproved } : skipToken,
    ),
  );

  const { data: selectedBubbler, isLoading: isLoadingDetail } = useQuery(
    t.bubbler.get.queryOptions(
      selectedId !== null ? { id: selectedId } : skipToken,
    ),
  );

  const latestGeoJsonRef = useRef<BubblerFeatureCollection>({
    type: "FeatureCollection",
    features: [],
  });
  const latestIsDarkRef = useRef(isDark);
  const latestSelectedIdRef = useRef(selectedId);
  const initialBubblerIdRef = useRef(selectedId);
  const handledInitialFlyRef = useRef(false);

  useEffect(() => {
    const container = mapContainer.current;
    if (!container || map.current) return;

    let debounceTimer: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;

    // Defer init by 1 frame so React StrictMode's mount->unmount->mount cycle
    // cancels the first init before any WebGL context is created.
    const rafId = requestAnimationFrame(() => {
      if (disposed) return;

      maptilersdk.config.apiKey = env.NEXT_PUBLIC_MAPTILER_API_KEY;
      maptilersdk.config.caching = window.isSecureContext;

      const initialDark = document.documentElement.classList.contains("dark");
      appliedDarkRef.current = initialDark;

      const instance = new maptilersdk.Map({
        container,
        style: getMapStyle(initialDark),
        center: [153.0251, -27.4698],
        zoom: 15,
        pitch: is3D ? 45 : 0,
        hash: true,
        fadeDuration: 0,
        navigationControl: "bottom-right",
        geolocateControl: "bottom-right",
      });

      const updateViewport = () => {
        const nextBounds = getViewportBounds(instance, MIN_FETCH_ZOOM);
        setZoomedOut(nextBounds === null);
        setBounds(nextBounds);
      };

      const scheduleViewportUpdate = () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(updateViewport, 250);
      };

      instance.on("load", () => {
        updateViewport();
        setMapReady(true);
      });
      instance.on("moveend", scheduleViewportUpdate);

      // Fires on both initial load and every setStyle() theme switch.
      instance.on("style.load", () => {
        addBubblerLayers(
          instance,
          latestGeoJsonRef.current,
          latestIsDarkRef.current,
          latestSelectedIdRef.current,
        );
      });

      instance.on("click", CLUSTER_LAYER_ID, async (e) => {
        const feature = e.features?.[0];
        if (!feature || feature.geometry.type !== "Point") return;
        const clusterId = feature.properties?.cluster_id as number | undefined;
        if (clusterId === undefined) return;

        const source = instance.getSource(BUBBLER_SOURCE_ID) as
          | maptilersdk.GeoJSONSource
          | undefined;
        if (!source) return;

        const zoom = await source.getClusterExpansionZoom(clusterId);
        instance.easeTo({
          center: feature.geometry.coordinates as [number, number],
          zoom,
        });
      });

      instance.on("click", POINT_LAYER_ID, (e) => {
        const id = e.features?.[0]?.properties?.id as number | undefined;
        if (typeof id === "number") {
          onSelectIdRef.current(id);
        }
      });

      instance.on("click", (e) => {
        const hits = instance.queryRenderedFeatures(e.point, {
          layers: [CLUSTER_LAYER_ID, POINT_LAYER_ID],
        });
        if (hits.length === 0) {
          onSelectIdRef.current(null);
        }
      });

      for (const layerId of [CLUSTER_LAYER_ID, POINT_LAYER_ID]) {
        instance.on("mouseenter", layerId, () => {
          instance.getCanvas().style.cursor = "pointer";
        });
        instance.on("mouseleave", layerId, () => {
          instance.getCanvas().style.cursor = "";
        });
      }

      map.current = instance;
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(debounceTimer);
      map.current?.remove();
      map.current = null;
      appliedDarkRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    onSelectIdRef.current = onSelectId;
  }, [onSelectId]);

  useEffect(() => {
    if (prevShowUnapprovedRef.current !== showUnapproved) {
      prevShowUnapprovedRef.current = showUnapproved;
      bubblerCacheRef.current = {};
    }

    if (latestBubblers) {
      for (const b of latestBubblers) {
        bubblerCacheRef.current[b.id] = b;
      }
    }

    if (selectedBubbler) {
      bubblerCacheRef.current[selectedBubbler.id] = {
        id: selectedBubbler.id,
        lat: selectedBubbler.lat,
        lng: selectedBubbler.lng,
        approved: selectedBubbler.approved,
      };
    }

    const geojson = toFeatureCollection(bubblerCacheRef.current);
    latestGeoJsonRef.current = geojson;
    latestIsDarkRef.current = isDark;

    if (map.current) {
      updateBubblerData(map.current, geojson);
    }
  }, [latestBubblers, selectedBubbler, isDark, showUnapproved]);

  useEffect(() => {
    if (
      !mapReady ||
      !map.current ||
      !selectedBubbler ||
      handledInitialFlyRef.current ||
      selectedBubbler.id !== initialBubblerIdRef.current
    ) {
      return;
    }

    handledInitialFlyRef.current = true;
    map.current.flyTo({
      center: [selectedBubbler.lng, selectedBubbler.lat],
      zoom: 16,
      duration: 900,
    });
  }, [mapReady, selectedBubbler]);

  useEffect(() => {
    latestSelectedIdRef.current = selectedId;
    if (map.current) {
      setSelectedBubblerFilter(map.current, selectedId);
    }
  }, [selectedId]);

  useEffect(() => {
    if (!map.current || appliedDarkRef.current === isDark) return;
    appliedDarkRef.current = isDark;
    map.current.setStyle(getMapStyle(isDark));
  }, [isDark]);

  useEffect(() => {
    if (!map.current) return;
    map.current.easeTo({ pitch: is3D ? 45 : 0, duration: 400 });
  }, [is3D]);

  useEffect(() => {
    if (!map.current || !target) return;

    bubblerCacheRef.current[target.id] = {
      id: target.id,
      lat: target.lat,
      lng: target.lng,
      approved: target.approved,
    };

    const geojson = toFeatureCollection(bubblerCacheRef.current);
    latestGeoJsonRef.current = geojson;
    updateBubblerData(map.current, geojson);

    map.current.flyTo({
      center: [target.lng, target.lat],
      zoom: 16,
      duration: 900,
    });
  }, [target]);

  return (
    <Box sx={{ position: "relative", width: "100%", height: "100dvh" }}>
      {isFetching && (
        <LinearProgress
          sx={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            zIndex: 20,
            height: 2,
          }}
        />
      )}

      <div ref={mapContainer} className="h-full w-full" />

      {zoomedOut && (
        <Paper
          elevation={3}
          sx={{
            position: "absolute",
            bottom: 24,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 10,
            px: 2,
            py: 0.75,
            borderRadius: 9999,
          }}
        >
          <Typography variant="caption" sx={{ fontWeight: 500 }}>
            Zoom in to load more bubblers
          </Typography>
        </Paper>
      )}

      {selectedId !== null && (
        <BubblerDetailCard
          bubbler={selectedBubbler}
          isLoading={isLoadingDetail}
          onClose={() => onSelectId(null)}
        />
      )}
    </Box>
  );
}
