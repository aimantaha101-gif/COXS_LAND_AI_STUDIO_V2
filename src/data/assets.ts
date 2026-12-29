import type { AssetEntry } from '../engine/assetStore.ts';
import { toAssetManifestEntries } from './audioAssetMap.ts';

/** Every verified asset is listed here and in docs/AUDIO_ASSET_MANIFEST.md. */
export const ASSET_MANIFEST: AssetEntry[] = toAssetManifestEntries();
