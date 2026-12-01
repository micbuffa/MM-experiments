import { hamsterballPublicAssetBase } from './hamsterballPublicAssets';
export const HAMSTERBALL_AVAILABLE =
  import.meta.env.DEV || import.meta.env.VITE_CHACHABALL_PUBLIC === '1';
export const HAMSTERBALL_ASSET_BASE = import.meta.env.DEV
  ? '/__local-roms/hamsterball/'
  : hamsterballPublicAssetBase(import.meta.env.BASE_URL);
