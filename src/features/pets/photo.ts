/**
 * Choosing and preparing a pet photo.
 *
 * 1. Permission: the photo library uses the system picker, which needs no
 *    permission on iOS 14+ or Android 13+. The camera always needs one. If the
 *    user said no and the OS won't ask again, the only way back is Settings.
 * 2. Pick, with a square crop.
 * 3. Shrink to 800px wide and re-encode as JPEG, so a 12 MP camera photo becomes
 *    roughly 100 KB before it is uploaded.
 *
 * The permission text shown by iOS comes from the expo-image-picker config
 * plugin in app.json, not from code.
 */
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

export type PhotoSource = 'library' | 'camera';

export type PreparedPhoto = { base64: string; mimeType: 'image/jpeg'; previewUri: string };

export type PickResult =
  | { kind: 'picked'; photo: PreparedPhoto }
  | { kind: 'cancelled' }
  | { kind: 'denied'; canAskAgain: boolean };

const TARGET_WIDTH = 800;

const pickerOptions: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: true,
  aspect: [1, 1],
  quality: 1, // compress once, below, not twice
};

export async function pickPetPhoto(source: PhotoSource): Promise<PickResult> {
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return { kind: 'denied', canAskAgain: permission.canAskAgain };
  }

  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(pickerOptions)
      : await ImagePicker.launchImageLibraryAsync(pickerOptions);
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return { kind: 'cancelled' };

  return { kind: 'picked', photo: await preparePhoto(asset.uri, asset.width, asset.height) };
}

/**
 * Both dimensions are computed here rather than passing `height: null`: the
 * docs say a null side is derived from the aspect ratio, but on web (SDK 58)
 * it isn't, and the canvas rejects a zero height. Small images aren't enlarged.
 */
export function targetSize(width: number, height: number): { width: number; height: number } | null {
  if (!width || !height || width <= TARGET_WIDTH) return null;
  return { width: TARGET_WIDTH, height: Math.round((height * TARGET_WIDTH) / width) };
}

export async function preparePhoto(uri: string, width: number, height: number): Promise<PreparedPhoto> {
  const context = ImageManipulator.manipulate(uri);
  const size = targetSize(width, height);
  if (size) context.resize(size);
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
  if (!saved.base64) throw new Error('Could not read the image');
  return { base64: saved.base64, mimeType: 'image/jpeg', previewUri: saved.uri };
}
