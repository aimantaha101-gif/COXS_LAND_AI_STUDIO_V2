// Real-time Minimap + Interactive Full Map backed directly by IslandWorld geometry & mapCoordinates.ts.
// Every rendered coastline, channel, road, building, island, bridge, waterfall, crash site, and airport
// is sampled from the actual live 3D world — zero decorative placeholder artwork.
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import {
  BRIDGE_DEF,
  WATERFALL_VIEWPOINT,
  getWaterfallOutflowWaypoints,
  riverCenterX,
  type IslandWorld,
} from '../systems/world/islandWorld.ts';
import {
  BRIDGE_ALIGNMENT_CANDIDATES,
  LARGE_ISLAND_CANDIDATES,
  PROVISIONAL_SELECTIONS,
  RAILWAY_STATION_CANDIDATES,
  WORLD_MAP_BOUNDS,
  getWorldPois,
  mapNormToWorld,
  worldToMapNorm,
  yawToMapHeadingRad,
  type PoiCategory,
} from '../systems/world/mapCoordinates.ts';

export type MapOverlayProps = {
  world: IslandWorld | null;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  isOpen: boolean;
  onToggle: (open: boolean) => void;
};

const BASE_TEX_W = 360;
const BASE_TEX_H = 336;
const MINIMAP_SIZE = 152;
const MINIMAP_VIEW_SPAN = 320; // meters across minimap square

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function categoryColor(cat: PoiCategory): string {
  switch (cat) {
    case 'military':
      return '#a3e635';
    case 'transport':
      return '#38bdf8';
    case 'mountain':
      return '#d6d3d1';
    case 'water':
      return '#22d3ee';
    case 'jungle':
      return '#4ade80';
    case 'island':
      return '#fde68a';
    case 'bridge':
      return '#cbd5e1';
    case 'candidate':
      return '#f59e0b';
    case 'residential':
      return '#fca5a5';
    case 'landmark':
      return '#fb923c';
    default:
      return '#f8fafc';
  }
}

/** Bakes a real shaded-relief raster canvas directly from IslandWorld height/surface queries. */
function bakeWorldMapCanvas(world: IslandWorld): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = BASE_TEX_W;
  c.height = BASE_TEX_H;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const img = ctx.createImageData(BASE_TEX_W, BASE_TEX_H);
  const data = img.data;
  const worldW = WORLD_MAP_BOUNDS.maxX - WORLD_MAP_BOUNDS.minX;
  const worldH = WORLD_MAP_BOUNDS.maxZ - WORLD_MAP_BOUNDS.minZ;
  const dx = worldW / BASE_TEX_W;
  const dz = worldH / BASE_TEX_H;

  for (let py = 0; py < BASE_TEX_H; py++) {
    const v = (py + 0.5) / BASE_TEX_H;
    for (let px = 0; px < BASE_TEX_W; px++) {
      const u = (px + 0.5) / BASE_TEX_W;
      const wp = mapNormToWorld(u, v);
      const h = world.terrainHeightAt(wp.x, wp.z);
      const surface = world.surfaceAt(wp.x, wp.z);
      const isEastCh = world.isEastChannelWater(wp.x, wp.z);
      const isRiver = !isEastCh && world.isRiverWater(wp.x, wp.z);

      let r = 11;
      let g = 55;
      let b = 98;

      if (isEastCh) {
        r = 19;
        g = 112;
        b = 148;
      } else if (isRiver) {
        r = 34;
        g = 152;
        b = 186;
      } else if (h < -4.2) {
        r = 8;
        g = 46;
        b = 88;
      } else if (h < -1.8) {
        r = 14;
        g = 86;
        b = 132;
      } else if (h < -0.04) {
        r = 36;
        g = 148;
        b = 166;
      } else {
        // Simple NW directional hillshade for mountains/ridges.
        const hW = world.terrainHeightAt(wp.x - dx, wp.z);
        const hN = world.terrainHeightAt(wp.x, wp.z - dz);
        const shade = clamp(((h - hW) + (h - hN)) * 0.085, -0.26, 0.26);

        if (surface === 'campPad') {
          r = 128;
          g = 130;
          b = 118;
        } else if (surface === 'beach' || h < 1.9) {
          r = 224;
          g = 204;
          b = 156;
        } else if (surface === 'rock' || h > 26) {
          const rockT = clamp((h - 20) / 38, 0, 1);
          r = 112 + rockT * 42;
          g = 108 + rockT * 36;
          b = 98 + rockT * 32;
        } else if (surface === 'hill') {
          r = 78;
          g = 108;
          b = 62;
        } else if (surface === 'forest') {
          r = 46;
          g = 88;
          b = 44;
        } else {
          r = 86;
          g = 132;
          b = 64;
        }

        r = clamp(Math.round(r * (1 + shade)), 0, 255);
        g = clamp(Math.round(g * (1 + shade)), 0, 255);
        b = clamp(Math.round(b * (1 + shade)), 0, 255);
      }

      const idx = (py * BASE_TEX_W + px) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return c;
}

function drawWorldFeatures(
  ctx: CanvasRenderingContext2D,
  world: IslandWorld,
  toScreen: (x: number, z: number) => { sx: number; sy: number },
  metersToPx: number,
  showLabels: boolean,
  zoom: number,
  showCandidates: boolean,
  playerX: number,
  playerZ: number,
  playerYaw: number,
): void {
  const s = world.structures;

  // 1. Paved roads from actual world structures.
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const road of s.pavedRoads) {
    if (road.points.length < 2) continue;
    ctx.beginPath();
    road.points.forEach((pt, idx) => {
      const p = toScreen(pt.x, pt.z);
      if (idx === 0) ctx.moveTo(p.sx, p.sy);
      else ctx.lineTo(p.sx, p.sy);
    });
    const isTrail = road.id === 'road-east-jungle-trail' || road.category === 'rural';
    ctx.strokeStyle = isTrail ? 'rgba(180,150,110,0.88)' : 'rgba(64,68,74,0.92)';
    ctx.lineWidth = Math.max(1.4, road.width * metersToPx);
    ctx.stroke();

    ctx.strokeStyle = isTrail ? 'rgba(220,200,165,0.35)' : 'rgba(232,235,238,0.45)';
    ctx.lineWidth = Math.max(0.6, road.width * metersToPx * 0.16);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Dolphin Mor roundabout ring.
  const dm = toScreen(s.dolphinMor.cx, s.dolphinMor.cz);
  ctx.save();
  ctx.beginPath();
  ctx.arc(dm.sx, dm.sy, Math.max(2.6, s.dolphinMor.outerRadius * metersToPx), 0, Math.PI * 2);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = Math.max(1.8, (s.dolphinMor.outerRadius - s.dolphinMor.innerRadius) * metersToPx);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(dm.sx, dm.sy, Math.max(1.2, s.dolphinMor.innerRadius * metersToPx), 0, Math.PI * 2);
  ctx.fillStyle = '#38bdf8';
  ctx.fill();
  ctx.restore();

  // 3. Airport runway + concrete apron.
  const apt = s.airport;
  const aptC = toScreen(apt.cx, apt.cz);
  ctx.save();
  const rwW = Math.max(3, apt.runwayWidth * metersToPx);
  const rwH = Math.max(10, apt.runwayLength * metersToPx);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(aptC.sx - rwW * 0.5, aptC.sy - rwH * 0.5, rwW, rwH);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = Math.max(0.8, metersToPx * 1.4);
  ctx.setLineDash([Math.max(2, rwH * 0.08), Math.max(2, rwH * 0.06)]);
  ctx.beginPath();
  ctx.moveTo(aptC.sx, aptC.sy - rwH * 0.44);
  ctx.lineTo(aptC.sx, aptC.sy + rwH * 0.44);
  ctx.stroke();
  ctx.setLineDash([]);
  const apC = toScreen(apt.apronX, apt.apronZ);
  ctx.fillStyle = 'rgba(148,163,184,0.85)';
  ctx.fillRect(
    apC.sx - (apt.apronWidth * metersToPx) * 0.5,
    apC.sy - (apt.apronDepth * metersToPx) * 0.5,
    Math.max(2, apt.apronWidth * metersToPx),
    Math.max(3, apt.apronDepth * metersToPx),
  );
  ctx.restore();

  // 4. Provisional railway track line.
  const rail = s.railwayStation;
  const rp = toScreen(rail.cx, rail.cz);
  ctx.save();
  ctx.translate(rp.sx, rp.sy);
  ctx.rotate(-rail.yaw);
  const trkHalf = Math.max(7, rail.trackLength * 0.5 * metersToPx);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = Math.max(1.5, metersToPx * 2.4);
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(-trkHalf, 11 * metersToPx);
  ctx.lineTo(trkHalf, 11 * metersToPx);
  ctx.stroke();
  ctx.restore();

  // 5. Bridges (Central River Bridge, East Channel Bridge, Provisional Sea Bridge).
  const cbX = riverCenterX(BRIDGE_DEF.centerZ);
  const cb = toScreen(cbX, BRIDGE_DEF.centerZ);
  ctx.save();
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1;
  const cbW = Math.max(6, BRIDGE_DEF.lengthX * metersToPx);
  const cbH = Math.max(3, BRIDGE_DEF.widthZ * metersToPx);
  ctx.fillRect(cb.sx - cbW * 0.5, cb.sy - cbH * 0.5, cbW, cbH);
  ctx.strokeRect(cb.sx - cbW * 0.5, cb.sy - cbH * 0.5, cbW, cbH);

  const eb = s.eastChannelBridge;
  const ebp = toScreen(eb.centerX, eb.centerZ);
  const ebW = Math.max(6, eb.lengthX * metersToPx);
  const ebH = Math.max(3, eb.widthZ * metersToPx);
  ctx.fillRect(ebp.sx - ebW * 0.5, ebp.sy - ebH * 0.5, ebW, ebH);
  ctx.strokeRect(ebp.sx - ebW * 0.5, ebp.sy - ebH * 0.5, ebW, ebH);

  const sb = s.largeIslandBridge;
  const sf = toScreen(sb.from.x, sb.from.z);
  const st = toScreen(sb.to.x, sb.to.z);
  ctx.strokeStyle = sb.provisional ? '#f59e0b' : '#f1f5f9';
  ctx.lineWidth = Math.max(2.6, sb.width * metersToPx);
  ctx.beginPath();
  ctx.moveTo(sf.sx, sf.sy);
  ctx.lineTo(st.sx, st.sy);
  ctx.stroke();
  ctx.restore();

  // 6. Building footprints.
  ctx.save();
  for (const b of s.buildings) {
    const bp = toScreen(b.cx, b.cz);
    const bw = Math.max(2, b.width * metersToPx);
    const bh = Math.max(2, b.depth * metersToPx);
    ctx.fillStyle = b.provisional
      ? 'rgba(245,158,11,0.9)'
      : b.district === 'armyCamp'
        ? '#a3e635'
        : b.district === 'airport'
          ? '#38bdf8'
          : b.district === 'saintMartin'
            ? '#fcd34d'
            : '#f8fafc';
    ctx.fillRect(bp.sx - bw * 0.5, bp.sy - bh * 0.5, bw, bh);
    ctx.strokeStyle = 'rgba(15,23,42,0.75)';
    ctx.lineWidth = 0.7;
    ctx.strokeRect(bp.sx - bw * 0.5, bp.sy - bh * 0.5, bw, bh);
  }
  ctx.restore();

  // 7. Waterfall outflow stream, plunge pool, overlook pad + Crashed Aircraft marker.
  const outflowPts = getWaterfallOutflowWaypoints();
  ctx.save();
  if (outflowPts.length >= 2) {
    ctx.beginPath();
    outflowPts.forEach((pt, idx) => {
      const p = toScreen(pt.x, pt.z);
      if (idx === 0) ctx.moveTo(p.sx, p.sy);
      else ctx.lineTo(p.sx, p.sy);
    });
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
    ctx.lineWidth = Math.max(1.6, 5.2 * metersToPx);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  const wf = toScreen(s.waterfall.poolX, s.waterfall.poolZ);
  ctx.beginPath();
  ctx.arc(wf.sx, wf.sy, Math.max(3.2, 11 * metersToPx), 0, Math.PI * 2);
  ctx.fillStyle = '#38bdf8';
  ctx.fill();
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const vp = toScreen(WATERFALL_VIEWPOINT.x, WATERFALL_VIEWPOINT.z);
  ctx.beginPath();
  ctx.arc(vp.sx, vp.sy, Math.max(1.8, 4.2 * metersToPx), 0, Math.PI * 2);
  ctx.fillStyle = '#e2e8f0';
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  const cr = toScreen(s.crashedAircraft.cx, s.crashedAircraft.cz);
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 2;
  const xSz = 4;
  ctx.beginPath();
  ctx.moveTo(cr.sx - xSz, cr.sy - xSz);
  ctx.lineTo(cr.sx + xSz, cr.sy + xSz);
  ctx.moveTo(cr.sx + xSz, cr.sy - xSz);
  ctx.lineTo(cr.sx - xSz, cr.sy + xSz);
  ctx.stroke();
  ctx.restore();

  // 8. Alternative Candidate Overlays (A/B/C) for approval review on full map.
  if (showCandidates && showLabels) {
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';

    for (const isl of LARGE_ISLAND_CANDIDATES) {
      const p = toScreen(isl.cx, isl.cz);
      ctx.save();
      ctx.translate(p.sx, p.sy);
      ctx.rotate(-isl.rotationRad);
      ctx.beginPath();
      ctx.ellipse(0, 0, Math.max(6, isl.rx * metersToPx), Math.max(6, isl.rz * metersToPx), 0, 0, Math.PI * 2);
      ctx.strokeStyle = isl.id === PROVISIONAL_SELECTIONS.largeIslandId ? '#fbbf24' : 'rgba(251,191,36,0.72)';
      ctx.lineWidth = isl.id === PROVISIONAL_SELECTIONS.largeIslandId ? 2 : 1.3;
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = 'rgba(15,23,42,0.9)';
      ctx.lineWidth = 2.6;
      ctx.strokeText(`${isl.id} (${isl.cx}, ${isl.cz})`, p.sx, p.sy + 3);
      ctx.fillText(`${isl.id} (${isl.cx}, ${isl.cz})`, p.sx, p.sy + 3);
    }

    for (const br of BRIDGE_ALIGNMENT_CANDIDATES) {
      const f = toScreen(br.from.x, br.from.z);
      const t = toScreen(br.to.x, br.to.z);
      ctx.beginPath();
      ctx.moveTo(f.sx, f.sy);
      ctx.lineTo(t.sx, t.sy);
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2;
      ctx.stroke();
      const mx = (f.sx + t.sx) * 0.5;
      const my = (f.sy + t.sy) * 0.5;
      ctx.fillStyle = '#ffedd5';
      ctx.strokeStyle = 'rgba(15,23,42,0.9)';
      ctx.lineWidth = 2.5;
      ctx.strokeText(br.id, mx, my - 4);
      ctx.fillText(br.id, mx, my - 4);
    }

    ctx.setLineDash([]);
    for (const rs of RAILWAY_STATION_CANDIDATES) {
      const p = toScreen(rs.x, rs.z);
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = rs.id === PROVISIONAL_SELECTIONS.railwayStationId ? '#f59e0b' : 'rgba(245,158,11,0.55)';
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = 'rgba(15,23,42,0.9)';
      ctx.lineWidth = 2.5;
      ctx.strokeText(`${rs.id} (${rs.x}, ${rs.z})`, p.sx, p.sy - 9);
      ctx.fillText(`${rs.id} (${rs.x}, ${rs.z})`, p.sx, p.sy - 9);
    }
    ctx.restore();
  }

  // 9. POI labels (readable outline halo, filtered by zoom on full map).
  if (showLabels) {
    const pois = getWorldPois(cbX);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = zoom >= 1.8 ? '700 11px system-ui, sans-serif' : '700 10px system-ui, sans-serif';
    for (const poi of pois) {
      if (zoom < (poi.minZoom ?? 1)) continue;
      const p = toScreen(poi.x, poi.z);
      const col = categoryColor(poi.category);
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, poi.status === 'candidate' ? 3.6 : 2.8, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = 'rgba(15,23,42,0.9)';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      const labelY = p.sy - 9;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(9,15,26,0.92)';
      ctx.strokeText(poi.shortLabel, p.sx, labelY);
      ctx.fillStyle = col;
      ctx.fillText(poi.shortLabel, p.sx, labelY);
    }
    ctx.restore();
  }

  // 10. Player position & live facing direction arrow.
  const pp = toScreen(playerX, playerZ);
  const heading = yawToMapHeadingRad(playerYaw);
  ctx.save();
  ctx.translate(pp.sx, pp.sy);
  ctx.rotate(heading);
  // Subtle sight cone
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, showLabels ? 20 : 16, -Math.PI * 0.5 - 0.36, -Math.PI * 0.5 + 0.36);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 224, 102, 0.24)';
  ctx.fill();
  // Arrow chevron
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(5.2, 5.8);
  ctx.lineTo(0, 2.8);
  ctx.lineTo(-5.2, 5.8);
  ctx.closePath();
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

export function MapOverlay({ world, playerX, playerZ, playerYaw, isOpen, onToggle }: MapOverlayProps) {
  const miniRef = useRef<HTMLCanvasElement>(null);
  const fullRef = useRef<HTMLCanvasElement>(null);
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0); // normalized offset in world meters
  const [panZ, setPanZ] = useState(0);
  const [showCandidates, setShowCandidates] = useState(true);
  const [showApprovalPanel, setShowApprovalPanel] = useState(false);
  const dragRef = useRef<{ id: number; lastX: number; lastY: number } | null>(null);

  const baseCanvas = useMemo(() => (world ? bakeWorldMapCanvas(world) : null), [world]);

  const resetView = useCallback(() => {
    setZoom(1);
    setPanX(0);
    setPanZ(0);
  }, []);

  const centerOnPlayer = useCallback(() => {
    setPanX(playerX - (WORLD_MAP_BOUNDS.minX + WORLD_MAP_BOUNDS.maxX) * 0.5);
    setPanZ(playerZ - (WORLD_MAP_BOUNDS.minZ + WORLD_MAP_BOUNDS.maxZ) * 0.5);
    setZoom((z) => Math.max(z, 2.2));
  }, [playerX, playerZ]);

  // Draw live compact minimap centered on player.
  useEffect(() => {
    const cvs = miniRef.current;
    if (!cvs || !world || !baseCanvas) return;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;
    const w = cvs.width;
    const h = cvs.height;
    ctx.fillStyle = '#082e58';
    ctx.fillRect(0, 0, w, h);

    const metersToPx = w / MINIMAP_VIEW_SPAN;
    const worldW = WORLD_MAP_BOUNDS.maxX - WORLD_MAP_BOUNDS.minX;
    const worldH = WORLD_MAP_BOUNDS.maxZ - WORLD_MAP_BOUNDS.minZ;

    const minX = playerX - MINIMAP_VIEW_SPAN * 0.5;
    const minZ = playerZ - MINIMAP_VIEW_SPAN * 0.5;
    const norm = worldToMapNorm(minX, minZ);
    const sx = norm.u * baseCanvas.width;
    const sy = norm.v * baseCanvas.height;
    const sw = (MINIMAP_VIEW_SPAN / worldW) * baseCanvas.width;
    const sh = (MINIMAP_VIEW_SPAN / worldH) * baseCanvas.height;

    ctx.drawImage(baseCanvas, sx, sy, sw, sh, 0, 0, w, h);

    drawWorldFeatures(
      ctx,
      world,
      (wx, wz) => ({
        sx: (wx - minX) * metersToPx,
        sy: (wz - minZ) * metersToPx,
      }),
      metersToPx,
      false,
      2,
      false,
      playerX,
      playerZ,
      playerYaw,
    );
  }, [world, baseCanvas, playerX, playerZ, playerYaw]);

  // Draw interactive full map modal.
  useEffect(() => {
    if (!isOpen) return;
    const cvs = fullRef.current;
    if (!cvs || !world || !baseCanvas) return;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;

    const w = cvs.width;
    const h = cvs.height;
    ctx.fillStyle = '#072a4f';
    ctx.fillRect(0, 0, w, h);

    const worldW = WORLD_MAP_BOUNDS.maxX - WORLD_MAP_BOUNDS.minX;
    const worldH = WORLD_MAP_BOUNDS.maxZ - WORLD_MAP_BOUNDS.minZ;
    const baseScale = Math.min(w / worldW, h / worldH) * 0.96;
    const metersToPx = baseScale * zoom;
    const centerWorldX = (WORLD_MAP_BOUNDS.minX + WORLD_MAP_BOUNDS.maxX) * 0.5 + panX;
    const centerWorldZ = (WORLD_MAP_BOUNDS.minZ + WORLD_MAP_BOUNDS.maxZ) * 0.5 + panZ;

    const toScreen = (wx: number, wz: number) => ({
      sx: w * 0.5 + (wx - centerWorldX) * metersToPx,
      sy: h * 0.5 + (wz - centerWorldZ) * metersToPx,
    });

    const topLeft = toScreen(WORLD_MAP_BOUNDS.minX, WORLD_MAP_BOUNDS.minZ);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(baseCanvas, topLeft.sx, topLeft.sy, worldW * metersToPx, worldH * metersToPx);

    // Subtle 200m coordinate grid for spatial reference.
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    for (let gx = -800; gx <= 800; gx += 200) {
      const p = toScreen(gx, 0);
      ctx.beginPath();
      ctx.moveTo(p.sx, 0);
      ctx.lineTo(p.sx, h);
      ctx.stroke();
    }
    for (let gz = -800; gz <= 800; gz += 200) {
      const p = toScreen(0, gz);
      ctx.beginPath();
      ctx.moveTo(0, p.sy);
      ctx.lineTo(w, p.sy);
      ctx.stroke();
    }
    ctx.restore();

    drawWorldFeatures(
      ctx,
      world,
      toScreen,
      metersToPx,
      true,
      zoom,
      showCandidates,
      playerX,
      playerZ,
      playerYaw,
    );
  }, [isOpen, world, baseCanvas, playerX, playerZ, playerYaw, zoom, panX, panZ, showCandidates]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>): void => {
    dragRef.current = { id: e.pointerId, lastX: e.clientX, lastY: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>): void => {
    const drag = dragRef.current;
    if (!drag || drag.id !== e.pointerId || !fullRef.current) return;
    const dx = e.clientX - drag.lastX;
    const dy = e.clientY - drag.lastY;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    const rect = fullRef.current.getBoundingClientRect();
    const worldW = WORLD_MAP_BOUNDS.maxX - WORLD_MAP_BOUNDS.minX;
    const worldH = WORLD_MAP_BOUNDS.maxZ - WORLD_MAP_BOUNDS.minZ;
    const baseScale = Math.min(rect.width / worldW, rect.height / worldH) * 0.96;
    const metersToPx = baseScale * zoom;
    setPanX((p) => clamp(p - dx / metersToPx, -worldW * 0.48, worldW * 0.48));
    setPanZ((p) => clamp(p - dy / metersToPx, -worldH * 0.48, worldH * 0.48));
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLCanvasElement>): void => {
    if (dragRef.current?.id === e.pointerId) dragRef.current = null;
  };

  const handleWheel = (e: ReactWheelEvent<HTMLCanvasElement>): void => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
    setZoom((z) => clamp(z * factor, 1, 5));
  };

  if (!world) return null;

  return (
    <>
      <button
        type="button"
        className="minimap-wrap"
        onClick={() => onToggle(true)}
        aria-label="Open full world map"
        title="Click or press M to open full map"
      >
        <canvas ref={miniRef} width={MINIMAP_SIZE} height={MINIMAP_SIZE} className="minimap-canvas" />
        <span className="minimap-north">N</span>
        <span className="minimap-coords">
          {Math.round(playerX)}, {Math.round(playerZ)} · M
        </span>
      </button>

      {isOpen && (
        <div className="map-modal-backdrop" role="dialog" aria-label="COX'S LAND World Map">
          <div className="map-modal-card">
            <div className="map-modal-header">
              <div>
                <strong>COX&apos;S LAND — World Map</strong>
                <span className="map-status-note">
                  {PROVISIONAL_SELECTIONS.approved ? 'Finalized' : 'Candidates* awaiting approval'}
                </span>
              </div>
              <div className="map-toolbar">
                <button type="button" onClick={() => setZoom((z) => clamp(z * 1.25, 1, 5))}>
                  +
                </button>
                <button type="button" onClick={() => setZoom((z) => clamp(z / 1.25, 1, 5))}>
                  −
                </button>
                <button type="button" onClick={centerOnPlayer}>
                  Me
                </button>
                <button type="button" onClick={resetView}>
                  Reset
                </button>
                <button
                  type="button"
                  aria-pressed={showCandidates}
                  onClick={() => setShowCandidates((v) => !v)}
                >
                  A/B/C
                </button>
                <button
                  type="button"
                  aria-pressed={showApprovalPanel}
                  onClick={() => setShowApprovalPanel((v) => !v)}
                >
                  Coords
                </button>
                <button type="button" onClick={() => onToggle(false)}>
                  Close
                </button>
              </div>
            </div>

            <div className="map-canvas-area">
              <canvas
                ref={fullRef}
                width={900}
                height={620}
                className="map-full-canvas"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onWheel={handleWheel}
              />
              {showApprovalPanel && (
                <div className="map-coords-drawer">
                  <div className="map-coords-section">
                    <strong>Railway Station Candidates</strong>
                    {RAILWAY_STATION_CANDIDATES.map((c) => (
                      <div key={c.id} className="map-coords-item">
                        <b>
                          {c.id}
                          {c.id === PROVISIONAL_SELECTIONS.railwayStationId ? ' (Preview)' : ''}
                        </b>
                        : ({c.x}, {c.z}) — {c.label}
                      </div>
                    ))}
                  </div>
                  <div className="map-coords-section">
                    <strong>Large Offshore Island Candidates</strong>
                    {LARGE_ISLAND_CANDIDATES.map((c) => (
                      <div key={c.id} className="map-coords-item">
                        <b>
                          {c.id}
                          {c.id === PROVISIONAL_SELECTIONS.largeIslandId ? ' (Preview)' : ''}
                        </b>
                        : ({c.cx}, {c.cz}) rx={c.rx}m rz={c.rz}m
                      </div>
                    ))}
                  </div>
                  <div className="map-coords-section">
                    <strong>Sea Bridge Alignment Candidates</strong>
                    {BRIDGE_ALIGNMENT_CANDIDATES.map((c) => (
                      <div key={c.id} className="map-coords-item">
                        <b>
                          {c.id}
                          {c.id === PROVISIONAL_SELECTIONS.bridgeId ? ' (Preview)' : ''}
                        </b>
                        : ({c.from.x},{c.from.z})→({c.to.x},{c.to.z})
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="map-legend">
              <span><i style={{ background: '#0e5684' }} />Ocean</span>
              <span><i style={{ background: '#2298ba' }} />River/Channel</span>
              <span><i style={{ background: '#e0cc9c' }} />Beach</span>
              <span><i style={{ background: '#2e582c' }} />Jungle</span>
              <span><i style={{ background: '#787266' }} />Mountain</span>
              <span><i style={{ background: '#38bdf8' }} />Airport</span>
              <span><i style={{ background: '#a3e635' }} />Army Camp</span>
              <span><i style={{ background: '#ef4444' }} />Crash Site</span>
              <span><i style={{ background: '#f59e0b' }} />Candidate*</span>
              <span className="map-zoom-readout">
                Zoom {zoom.toFixed(1)}× · Player ({Math.round(playerX)}, {Math.round(playerZ)})
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
