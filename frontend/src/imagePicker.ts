// Image picker helper that works on web + native (Expo).
// Returns a base64 data URI string, or null if canceled.
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

export type ImagePickResult = {
  dataUri: string;
  width: number;
  height: number;
  fileSize?: number;
} | null;

export async function pickImageAsBase64(opts: {
  aspect?: [number, number];
  quality?: number;
  maxBytes?: number; // optional limit, default 5 MB
} = {}): Promise<ImagePickResult> {
  const quality = opts.quality ?? 0.6;
  const aspect = opts.aspect;

  // On web, use a native <input type="file"> for best results
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    return new Promise<ImagePickResult>((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return resolve(null);
        if (opts.maxBytes && file.size > opts.maxBytes) {
          alert(`Image too large (max ${(opts.maxBytes / 1024 / 1024).toFixed(1)} MB).`);
          return resolve(null);
        }
        const reader = new FileReader();
        reader.onload = () => {
          const dataUri = reader.result as string;
          // Inline-resize to keep payload reasonable
          const img = new Image();
          img.onload = () => {
            const targetMaxW = aspect ? 1600 : 1200;
            const scale = Math.min(1, targetMaxW / img.width);
            const w = Math.round(img.width * scale);
            const h = Math.round(img.height * scale);
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx?.drawImage(img, 0, 0, w, h);
            const compressed = canvas.toDataURL('image/jpeg', quality);
            resolve({ dataUri: compressed, width: w, height: h, fileSize: compressed.length });
          };
          img.onerror = () => resolve({ dataUri, width: 0, height: 0, fileSize: dataUri.length });
          img.src = dataUri;
        };
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
      };
      input.click();
    });
  }

  // Native: ask for permission then launch the library
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    return null;
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    base64: true,
    allowsEditing: !!aspect,
    aspect,
    quality,
  });
  if (result.canceled || !result.assets?.[0]) return null;
  const asset = result.assets[0];
  const dataUri = asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri;
  return {
    dataUri,
    width: asset.width || 0,
    height: asset.height || 0,
    fileSize: asset.fileSize,
  };
}
