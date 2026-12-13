import * as maptilersdk from "@maptiler/sdk";

export const BUBBLER_SOURCE_ID = "bubblers";
export const CLUSTER_HALO_LAYER_ID = "bubbler-cluster-halo";
export const CLUSTER_LAYER_ID = "bubbler-clusters";
export const CLUSTER_COUNT_LAYER_ID = "bubbler-cluster-count";
export const POINT_LAYER_ID = "bubbler-points";
export const SELECTED_LAYER_ID = "bubbler-selected";
const PIN_IMAGE_ID = "bubbler-pin";
const PIN_UNAPPROVED_IMAGE_ID = "bubbler-pin-unapproved";
const SELECTED_PIN_IMAGE_ID = "bubbler-pin-selected";
const SELECTED_PIN_UNAPPROVED_IMAGE_ID = "bubbler-pin-selected-unapproved";

export interface ViewportBounds {
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
}

export interface BubblerPoint {
  id: number;
  lat: number;
  lng: number;
  approved: boolean;
}

export type BubblerFeatureCollection = GeoJSON.FeatureCollection<
  GeoJSON.Point,
  { id: number; approved: boolean }
>;

export function toFeatureCollection(
  bubblers: Record<number, BubblerPoint>,
): BubblerFeatureCollection {
  return {
    type: "FeatureCollection",
    features: Object.values(bubblers).map((b) => ({
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [b.lng, b.lat],
      },
      properties: { id: b.id, approved: b.approved },
    })),
  };
}

export function getMapStyle(isDark: boolean) {
  return isDark
    ? maptilersdk.MapStyle.STREETS.DARK
    : maptilersdk.MapStyle.STREETS.PASTEL;
}

function wrapLng(lng: number): number {
  return ((((lng + 180) % 360) + 360) % 360) - 180;
}

export function getViewportBounds(
  map: maptilersdk.Map,
  minZoom: number,
): ViewportBounds | null {
  if (map.getZoom() < minZoom) return null;
  const bounds = map.getBounds();
  const rawWest = bounds.getWest();
  const rawEast = bounds.getEast();

  let startLng = -180;
  let endLng = 180;

  if (rawEast - rawWest < 360) {
    const west = wrapLng(rawWest);
    const east = wrapLng(rawEast);
    if (west <= east) {
      startLng = west;
      endLng = east;
    } else if (180 - west >= east + 180) {
      startLng = west;
      endLng = 180;
    } else {
      startLng = -180;
      endLng = east;
    }
  }

  return {
    startLat: bounds.getSouth(),
    startLng,
    endLat: bounds.getNorth(),
    endLng,
  };
}

function createBubblerPinImage(
  isDark: boolean,
  unapproved = false,
): ImageData {
  const size = 64; // 32px logical at 2x pixelRatio
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const cx = size / 2;
  const cy = size / 2 - 2;
  const radius = 21;

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = isDark ? "#1f1f1f" : "#ffffff";
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = isDark ? "#1f1f1f" : "#ffffff";
  ctx.fill();

  const grad = ctx.createLinearGradient(cx, cy - radius, cx, cy + radius);
  if (unapproved) {
    grad.addColorStop(0, isDark ? "#fbbf24" : "#f59e0b");
    grad.addColorStop(1, isDark ? "#ea580c" : "#d97706");
  } else if (isDark) {
    grad.addColorStop(0, "#38bdf8");
    grad.addColorStop(1, "#0284c7");
  } else {
    grad.addColorStop(0, "#0ea5e9");
    grad.addColorStop(1, "#0369a1");
  }
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 3.5, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx, cy - 10);
  ctx.bezierCurveTo(cx + 8, cy - 1, cx + 8, cy + 5, cx + 5.5, cy + 8.5);
  ctx.arc(cx, cy + 4.5, 6.8, 0.45, Math.PI - 0.45, false);
  ctx.bezierCurveTo(cx - 8, cy + 5, cx - 8, cy - 1, cx, cy - 10);
  ctx.closePath();
  ctx.fillStyle = "#ffffff";
  ctx.fill();

  return ctx.getImageData(0, 0, size, size);
}

function createSelectedPinImage(
  isDark: boolean,
  unapproved = false,
): ImageData {
  const width = 76;
  const height = 96; // 38x48 logical at 2x pixelRatio
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  const cx = width / 2;
  const headY = 34;
  const tipY = 88;
  const r = 24;

  const drawPinPath = () => {
    ctx.beginPath();
    ctx.moveTo(cx, tipY);
    ctx.bezierCurveTo(cx - 10, tipY - 18, cx - r, headY + 14, cx - r, headY);
    ctx.arc(cx, headY, r, Math.PI, 0, false);
    ctx.bezierCurveTo(cx + r, headY + 14, cx + 10, tipY - 18, cx, tipY);
    ctx.closePath();
  };

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.4)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  drawPinPath();
  ctx.fillStyle = isDark ? "#1f1f1f" : "#ffffff";
  ctx.fill();
  ctx.restore();

  drawPinPath();
  ctx.fillStyle = isDark ? "#1f1f1f" : "#ffffff";
  ctx.fill();

  ctx.save();
  ctx.translate(cx, headY);
  ctx.scale(0.84, 0.84);
  ctx.translate(-cx, -headY);
  drawPinPath();
  const grad = ctx.createLinearGradient(cx, headY - r, cx, tipY);
  if (unapproved) {
    grad.addColorStop(0, isDark ? "#fcd34d" : "#fbbf24");
    grad.addColorStop(1, isDark ? "#ea580c" : "#d97706");
  } else if (isDark) {
    grad.addColorStop(0, "#7dd3fc");
    grad.addColorStop(1, "#0284c7");
  } else {
    grad.addColorStop(0, "#38bdf8");
    grad.addColorStop(1, "#1a73e8");
  }
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.moveTo(cx, headY - 11);
  ctx.bezierCurveTo(
    cx + 9,
    headY - 1,
    cx + 9,
    headY + 6,
    cx + 6,
    headY + 9.5,
  );
  ctx.arc(cx, headY + 5, 7.5, 0.45, Math.PI - 0.45, false);
  ctx.bezierCurveTo(
    cx - 9,
    headY + 6,
    cx - 9,
    headY - 1,
    cx,
    headY - 11,
  );
  ctx.closePath();
  ctx.fillStyle = "#ffffff";
  ctx.fill();

  return ctx.getImageData(0, 0, width, height);
}

function getClusterColorExpression(
  isDark: boolean,
): maptilersdk.ExpressionSpecification {
  return [
    "step",
    ["get", "point_count"],
    isDark ? "#38bdf8" : "#0ea5e9",
    20,
    isDark ? "#60a5fa" : "#1a73e8",
    100,
    isDark ? "#818cf8" : "#1d4ed8",
  ];
}

/**
 * Adds the GeoJSON source, pin icon, and cluster/point layers on `style.load`.
 */
export function addBubblerLayers(
  map: maptilersdk.Map,
  data: BubblerFeatureCollection,
  isDark: boolean,
  selectedId: number | null,
) {
  if (!map.hasImage(PIN_IMAGE_ID)) {
    map.addImage(PIN_IMAGE_ID, createBubblerPinImage(isDark, false), {
      pixelRatio: 2,
    });
  }
  if (!map.hasImage(PIN_UNAPPROVED_IMAGE_ID)) {
    map.addImage(PIN_UNAPPROVED_IMAGE_ID, createBubblerPinImage(isDark, true), {
      pixelRatio: 2,
    });
  }
  if (!map.hasImage(SELECTED_PIN_IMAGE_ID)) {
    map.addImage(SELECTED_PIN_IMAGE_ID, createSelectedPinImage(isDark, false), {
      pixelRatio: 2,
    });
  }
  if (!map.hasImage(SELECTED_PIN_UNAPPROVED_IMAGE_ID)) {
    map.addImage(
      SELECTED_PIN_UNAPPROVED_IMAGE_ID,
      createSelectedPinImage(isDark, true),
      { pixelRatio: 2 },
    );
  }

  if (map.getSource(BUBBLER_SOURCE_ID)) {
    updateBubblerData(map, data);
    setSelectedBubblerFilter(map, selectedId);
    return;
  }

  const clusterColor = getClusterColorExpression(isDark);
  const stroke = isDark ? "#1f1f1f" : "#ffffff";

  map.addSource(BUBBLER_SOURCE_ID, {
    type: "geojson",
    data,
    cluster: true,
    clusterMaxZoom: 14,
    clusterRadius: 48,
  });

  map.addLayer({
    id: CLUSTER_HALO_LAYER_ID,
    type: "circle",
    source: BUBBLER_SOURCE_ID,
    filter: ["has", "point_count"],
    paint: {
      "circle-color": clusterColor,
      "circle-radius": ["step", ["get", "point_count"], 24, 20, 30, 100, 36],
      "circle-opacity": 0.22,
    },
  });

  map.addLayer({
    id: CLUSTER_LAYER_ID,
    type: "circle",
    source: BUBBLER_SOURCE_ID,
    filter: ["has", "point_count"],
    paint: {
      "circle-color": clusterColor,
      "circle-radius": ["step", ["get", "point_count"], 17, 20, 22, 100, 27],
      "circle-stroke-width": 2.5,
      "circle-stroke-color": stroke,
    },
  });

  map.addLayer({
    id: CLUSTER_COUNT_LAYER_ID,
    type: "symbol",
    source: BUBBLER_SOURCE_ID,
    filter: ["has", "point_count"],
    layout: {
      "text-field": "{point_count_abbreviated}",
      "text-size": 13,
      "text-allow-overlap": true,
    },
    paint: {
      "text-color": isDark ? "#0f172a" : "#ffffff",
    },
  });

  map.addLayer({
    id: POINT_LAYER_ID,
    type: "symbol",
    source: BUBBLER_SOURCE_ID,
    filter: [
      "all",
      ["!", ["has", "point_count"]],
      ["!=", ["get", "id"], selectedId ?? -1],
    ],
    layout: {
      "icon-image": [
        "case",
        ["==", ["get", "approved"], false],
        PIN_UNAPPROVED_IMAGE_ID,
        PIN_IMAGE_ID,
      ],
      "icon-size": ["interpolate", ["linear"], ["zoom"], 8, 0.7, 14, 0.95],
      "icon-allow-overlap": true,
      "icon-ignore-placement": true,
    },
    paint: {
      "icon-opacity-transition": { duration: 0 },
    },
  });

  map.addLayer({
    id: SELECTED_LAYER_ID,
    type: "symbol",
    source: BUBBLER_SOURCE_ID,
    filter: ["==", ["get", "id"], selectedId ?? -1],
    layout: {
      "icon-image": [
        "case",
        ["==", ["get", "approved"], false],
        SELECTED_PIN_UNAPPROVED_IMAGE_ID,
        SELECTED_PIN_IMAGE_ID,
      ],
      "icon-anchor": "bottom",
      "icon-size": ["interpolate", ["linear"], ["zoom"], 8, 0.8, 14, 1.05],
      "icon-allow-overlap": true,
      "icon-ignore-placement": true,
    },
    paint: {
      "icon-opacity-transition": { duration: 0 },
    },
  });
}

/**
 * Updates the existing GeoJSON source data in place.
 */
export function updateBubblerData(
  map: maptilersdk.Map,
  data: BubblerFeatureCollection,
) {
  const source = map.getSource(BUBBLER_SOURCE_ID) as
    | maptilersdk.GeoJSONSource
    | undefined;
  if (source) {
    source.setData(data);
  }
}

/**
 * Updates the selected-pin and dot filters without re-uploading GeoJSON data.
 */
export function setSelectedBubblerFilter(
  map: maptilersdk.Map,
  selectedId: number | null,
) {
  if (map.getLayer(POINT_LAYER_ID)) {
    map.setFilter(POINT_LAYER_ID, [
      "all",
      ["!", ["has", "point_count"]],
      ["!=", ["get", "id"], selectedId ?? -1],
    ]);
  }
  if (map.getLayer(SELECTED_LAYER_ID)) {
    map.setFilter(SELECTED_LAYER_ID, ["==", ["get", "id"], selectedId ?? -1]);
  }
}
