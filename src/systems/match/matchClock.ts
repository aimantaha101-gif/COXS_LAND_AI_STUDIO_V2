// Match-tied ~72% day / ~28% night solar cycle (10-20 min selectable, default 15).
// For a 20-minute match: ~14.4 min daylight, ~5.6 min night (night never exceeds day).
// Starts at golden morning sunrise so the island opens bright and clear instead of dark night.
export const MATCH_DURATION = {
  minMinutes: 10,
  maxMinutes: 20,
  defaultMinutes: 15,
} as const;

export const DAY_FRACTION = 0.72; // 72% day (14.4 min on 20m match), 28% night (5.6 min on 20m match).
export const NIGHT_FRACTION = 1 - DAY_FRACTION;

export type DayPhase = 'night' | 'sunrise' | 'day' | 'sunset';
export type WeatherState = 'clear' | 'cloudy' | 'rain';
export type DetailedWeatherState =
  | 'clear'
  | 'cloudy'
  | 'lightRain'
  | 'heavyRain'
  | 'thunderstorm'
  | 'postRainDamp'
  | 'drying';

export type LightingSnapshot = {
  progress: number; // 0..1 across match duration
  dayRatio: number; // 0 = full night, 1 = full bright day
  phase: DayPhase;
  weather: WeatherState; // Backward-compatible summary ('clear' | 'cloudy' | 'rain')
  detailedWeather: DetailedWeatherState;
  cloudCoverage: number; // 0.35..0.95
  cloudColor: number;
  cloudShadowColor: number;
  cloudOpacity: number;
  rainIntensity: number; // 0..1
  groundWetness: number; // 0..1 (soil/grass dampness)
  roadWetness: number; // 0..1 (asphalt wetness — dries fastest under sun & wind)
  forestWetness: number; // 0..1 (shaded jungle/forest floor — stays damp longest)
  puddleLevel: number; // 0..1 (surface puddles in depressions, shrink slowly post-rain)
  visibilityFactor: number; // 0.42..1.0 (fog draw-distance multiplier)
  humidity: number; // 0..1
  windStrength: number; // 0.2..1
  windDirectionRad: number; // radians, rotates gradually across monsoon sequence
  lightningFlash: number; // 0..1 brief deterministic pulse during thunderstorm
  sunDirection: { x: number; y: number; z: number };
  sunVisible: boolean;
  sunIntensity: number;
  ambientIntensity: number;
  hemiGroundColor: number;
  skyZenith: number;
  skyHorizon: number;
  sunColor: number;
  fogColor: number;
  lavaGlow: number;
};

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0 || 1));
  return t * t * (3 - 2 * t);
}

function lerpHex(a: number, b: number, t: number): number {
  const k = clamp01(t);
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  const r = Math.round(ar + (br - ar) * k);
  const g = Math.round(ag + (bg - ag) * k);
  const bl = Math.round(ab + (bb - ab) * k);
  return (r << 16) | (g << 8) | bl;
}

export class MatchClock {
  readonly durationSeconds: number;
  elapsedSeconds = 0;

  constructor(durationMinutes: number = MATCH_DURATION.defaultMinutes) {
    const clamped = Math.min(MATCH_DURATION.maxMinutes, Math.max(MATCH_DURATION.minMinutes, durationMinutes));
    this.durationSeconds = Math.round(clamped * 60);
  }

  advance(dtSeconds: number): void {
    if (!(dtSeconds > 0)) return;
    this.elapsedSeconds = Math.min(this.durationSeconds, this.elapsedSeconds + dtSeconds);
  }

  reset(): void {
    this.elapsedSeconds = 0;
  }

  remainingSeconds(): number {
    return Math.max(0, this.durationSeconds - this.elapsedSeconds);
  }

  progress(): number {
    return clamp01(this.elapsedSeconds / this.durationSeconds);
  }

  isTimeUp(): boolean {
    return this.elapsedSeconds >= this.durationSeconds;
  }

  /**
   * Exact 72% day / 28% night timeline driven directly by match elapsed progress:
   * - 0.00 .. 0.09 : Warm sunrise (sun climbs smoothly from horizon)
   * - 0.09 .. 0.62 : Tropical daylight with full monsoon sequence:
   *     0.31 .. 0.37 cloudy -> 0.37 .. 0.41 lightRain -> 0.41 .. 0.45 heavyRain
   *     -> 0.45 .. 0.48 thunderstorm -> 0.48 .. 0.54 postRainDamp -> 0.54 .. 0.63 drying
   * - 0.62 .. 0.72 : Warm sunset descending smoothly to dusk
   * - 0.72 .. 1.00 : Cool blue night (28% of match — 5.6 min on 20-min match)
   */
  getLighting(): LightingSnapshot {
    const p = this.progress();
    let sunY: number;
    let sunX: number;
    const sunZ = 0.24;

    if (p <= DAY_FRACTION) {
      // Daytime arc: angle 0.05*PI at opening sunrise (already glowing above horizon) -> PI at sunset.
      const dayT = p / DAY_FRACTION;
      const angle = (0.05 + dayT * 0.95) * Math.PI;
      sunY = Math.sin(angle);
      sunX = -Math.cos(angle);
    } else {
      // Night arc below horizon: 0..PI mapped to negative sin.
      const nightT = (p - DAY_FRACTION) / NIGHT_FRACTION;
      const angle = nightT * Math.PI;
      sunY = -Math.sin(angle);
      sunX = Math.cos(angle);
    }
    const norm = Math.hypot(sunX, sunY, sunZ) || 1;

    // Smooth daylight factor (never snapping abruptly).
    const dayRatio = clamp01((sunY + 0.08) / 0.34);
    const sunriseBand = p < 0.11 ? 1 - Math.abs(p - 0.03) / 0.11 : 0;
    const sunsetBand = p > 0.59 && p < 0.75 ? 1 - Math.abs(p - 0.675) / 0.085 : 0;
    const twilight = clamp01(Math.max(sunriseBand, sunsetBand));

    let phase: DayPhase;
    if (p < 0.09) phase = 'sunrise';
    else if (p < 0.62) phase = 'day';
    else if (p < DAY_FRACTION) phase = 'sunset';
    else phase = 'night';

    // Full deterministic monsoon weather progression while preserving legacy 'cloudy' (0.31..0.41) & 'rain' (0.41..0.48).
    let weather: WeatherState = 'clear';
    let detailedWeather: DetailedWeatherState = 'clear';
    let cloudCoverage = 0.48;
    let rainIntensity = 0;
    let windStrength = 0.38;
    let lightningFlash = 0;

    // Gradually shifting Bay of Bengal monsoon wind angle.
    const windDirectionRad = 0.42 + Math.sin(p * Math.PI * 3.1) * 0.55 + Math.cos(p * Math.PI * 1.7) * 0.28;

    if (p >= 0.31 && p < 0.37) {
      weather = 'cloudy';
      detailedWeather = 'cloudy';
      const t = (p - 0.31) / 0.06;
      cloudCoverage = 0.66 + t * 0.14;
      windStrength = 0.54 + t * 0.12;
    } else if (p >= 0.37 && p < 0.41) {
      weather = 'cloudy';
      detailedWeather = 'lightRain';
      const t = (p - 0.37) / 0.04;
      cloudCoverage = 0.8 + t * 0.08;
      rainIntensity = 0.14 + t * 0.28;
      windStrength = 0.66 + t * 0.12;
    } else if (p >= 0.41 && p < 0.45) {
      weather = 'rain';
      detailedWeather = 'heavyRain';
      const t = (p - 0.41) / 0.04;
      cloudCoverage = 0.92;
      rainIntensity = 0.56 + Math.sin(t * Math.PI * 0.7) * 0.42;
      windStrength = 0.82 + t * 0.12;
    } else if (p >= 0.45 && p < 0.48) {
      weather = 'rain';
      detailedWeather = 'thunderstorm';
      const t = (p - 0.45) / 0.03;
      cloudCoverage = 0.95;
      rainIntensity = 0.88 - t * 0.56;
      windStrength = 0.94 - t * 0.24;
      // Deterministic rare lightning flashes (3 crisp brief pulses across the storm window).
      const pulsePhase = ((p - 0.45) / 0.03) * 3.0;
      const frac = pulsePhase - Math.floor(pulsePhase);
      if (frac > 0.22 && frac < 0.29) {
        lightningFlash = Math.sin(((frac - 0.22) / 0.07) * Math.PI);
      } else if (frac > 0.31 && frac < 0.34) {
        lightningFlash = 0.55 * Math.sin(((frac - 0.31) / 0.03) * Math.PI);
      }
    } else if (p >= 0.48 && p < 0.54) {
      weather = 'clear';
      detailedWeather = 'postRainDamp';
      const t = (p - 0.48) / 0.06;
      cloudCoverage = 0.74 - t * 0.16;
      windStrength = 0.56 - t * 0.14;
    } else if (p >= 0.54 && p < 0.63) {
      weather = 'clear';
      detailedWeather = 'drying';
      const t = (p - 0.54) / 0.09;
      cloudCoverage = 0.58 - t * 0.12;
      windStrength = 0.42 - t * 0.06;
    } else if (phase === 'night') {
      cloudCoverage = 0.42;
      windStrength = 0.32;
    }

    // Differential surface wetness & drying curves (sun + wind accelerate drying on exposed surfaces).
    const dryAccel = 0.75 + dayRatio * 0.35 + windStrength * 0.22;
    let groundWetness = 0;
    let roadWetness = 0;
    let forestWetness = 0;
    let puddleLevel = 0;
    if (p >= 0.37 && p < 0.48) {
      // Wetting phase: roads darken rapidly, soil builds up, shaded forest saturates.
      roadWetness = smoothstep(0.37, 0.42, p);
      groundWetness = smoothstep(0.375, 0.435, p);
      forestWetness = smoothstep(0.38, 0.445, p);
      puddleLevel = smoothstep(0.4, 0.46, p);
    } else if (p >= 0.48 && p < 0.65) {
      // Post-rain drying phase: asphalt dries fastest, soil/grass medium, shaded forest floor stays damp longest.
      const sinceRain = p - 0.48;
      roadWetness = clamp01(1 - sinceRain / (0.10 / dryAccel));
      groundWetness = clamp01(1 - sinceRain / (0.145 / dryAccel));
      forestWetness = clamp01(1 - sinceRain / (0.205 / (0.65 + dryAccel * 0.35)));
      puddleLevel = clamp01(1 - sinceRain / (0.115 / dryAccel));
    }

    const humidity = clamp01(0.42 + cloudCoverage * 0.22 + Math.max(rainIntensity, groundWetness * 0.55) * 0.36);
    const visibilityFactor = clamp01(
      1.0 -
        rainIntensity * 0.46 -
        (detailedWeather === 'thunderstorm' ? 0.12 : 0) -
        (detailedWeather === 'postRainDamp' ? 0.12 : 0) -
        (detailedWeather === 'cloudy' ? 0.08 : 0),
    );
    const clampedVisibility = Math.max(0.42, visibilityFactor);

    const overcast =
      detailedWeather === 'thunderstorm'
        ? 0.72
        : weather === 'rain'
          ? 0.55 * rainIntensity + 0.22
          : detailedWeather === 'lightRain'
            ? 0.42
            : weather === 'cloudy'
              ? 0.32
              : detailedWeather === 'postRainDamp'
                ? 0.22 * (1 - (p - 0.48) / 0.06)
                : 0;

    // Sky gradient palettes.
    const nightZenith = 0x0d1b38;
    const nightHorizon = 0x20355a;
    const dayZenith = 0x2f88d6;
    const dayHorizon = 0xc5e7f7;
    const sunriseZenith = 0x7b6ea8;
    const sunriseHorizon = 0xf4a27b;
    const sunsetZenith = 0x5c4f7a;
    const sunsetHorizon = 0xf08646;

    let skyZenith = lerpHex(nightZenith, dayZenith, dayRatio);
    let skyHorizon = lerpHex(nightHorizon, dayHorizon, dayRatio);
    if (sunriseBand > 0.01) {
      skyZenith = lerpHex(skyZenith, sunriseZenith, sunriseBand * 0.52);
      skyHorizon = lerpHex(skyHorizon, sunriseHorizon, sunriseBand * 0.86);
    }
    if (sunsetBand > 0.01) {
      skyZenith = lerpHex(skyZenith, sunsetZenith, sunsetBand * 0.62);
      skyHorizon = lerpHex(skyHorizon, sunsetHorizon, sunsetBand * 0.92);
    }
    if (overcast > 0.01) {
      skyZenith = lerpHex(skyZenith, 0x596d80, overcast * 0.68);
      skyHorizon = lerpHex(skyHorizon, 0x91a3b2, overcast * 0.74);
    }
    if (lightningFlash > 0.02) {
      skyZenith = lerpHex(skyZenith, 0xdceeff, lightningFlash * 0.55);
      skyHorizon = lerpHex(skyHorizon, 0xeef6ff, lightningFlash * 0.62);
    }

    // Cloud colors react naturally to sun angle & weather.
    let cloudColor = lerpHex(0x2d3f5e, 0xfafcff, dayRatio);
    let cloudShadowColor = lerpHex(0x162136, 0x9ab0c4, dayRatio);
    if (twilight > 0.01) {
      cloudColor = lerpHex(cloudColor, 0xffc093, twilight * 0.85);
      cloudShadowColor = lerpHex(cloudShadowColor, 0xb06b6a, twilight * 0.6);
    }
    if (overcast > 0.01) {
      cloudColor = lerpHex(cloudColor, 0x8696a6, overcast * 0.78);
      cloudShadowColor = lerpHex(cloudShadowColor, 0x485563, overcast * 0.75);
    }
    if (lightningFlash > 0.02) {
      cloudColor = lerpHex(cloudColor, 0xf4f9ff, lightningFlash * 0.65);
    }
    const cloudOpacity = phase === 'night' ? 0.34 : 0.72 + overcast * 0.22;

    let sunColor = lerpHex(0xff8e4a, 0xfff5dc, clamp01(sunY * 2.1));
    if (overcast > 0.01) sunColor = lerpHex(sunColor, 0xd8e1ea, overcast * 0.48);

    const sunIntensity = (0.28 + dayRatio * 1.55) * (1 - overcast * 0.44) + lightningFlash * 0.9;
    const ambientIntensity = (0.48 + dayRatio * 1.05) * (1 - overcast * 0.18) + lightningFlash * 0.85;
    const hemiGroundColor = lerpHex(0x213245, 0x7b7256, dayRatio);
    const lavaGlow = 1 - dayRatio;

    return {
      progress: p,
      dayRatio,
      phase,
      weather,
      detailedWeather,
      cloudCoverage,
      cloudColor,
      cloudShadowColor,
      cloudOpacity,
      rainIntensity,
      groundWetness,
      roadWetness,
      forestWetness,
      puddleLevel,
      visibilityFactor: clampedVisibility,
      humidity,
      windStrength,
      windDirectionRad,
      lightningFlash,
      sunDirection: { x: sunX / norm, y: sunY / norm, z: sunZ / norm },
      sunVisible: sunY > -0.06,
      sunIntensity,
      ambientIntensity,
      hemiGroundColor,
      skyZenith,
      skyHorizon,
      sunColor,
      fogColor: skyHorizon,
      lavaGlow,
    };
  }
}

export function formatMatchTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}
