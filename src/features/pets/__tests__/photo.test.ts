import { targetSize } from '../photo';

// photo.ts imports the native picker and manipulator; only the pure sizing logic is
// tested here. Jest hoists jest.mock() above the import, so the mocks apply to it.
jest.mock('expo-image-picker', () => ({}));
jest.mock('expo-image-manipulator', () => ({ ImageManipulator: {}, SaveFormat: { JPEG: 'jpeg' } }));

describe('targetSize', () => {
  it('scales large photos to 800px wide, keeping the aspect ratio', () => {
    expect(targetSize(4032, 3024)).toEqual({ width: 800, height: 600 });
    expect(targetSize(3000, 3000)).toEqual({ width: 800, height: 800 });
  });

  it('never enlarges a small photo', () => {
    expect(targetSize(640, 480)).toBeNull();
    expect(targetSize(800, 800)).toBeNull();
  });

  it('skips resizing when the size is unknown', () => {
    expect(targetSize(0, 0)).toBeNull();
  });
});
