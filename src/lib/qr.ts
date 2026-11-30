/**
 * QR layout without any UI: which modules are dark, merged into horizontal runs.
 * Pure TypeScript, so it can be tested and checked with a decoder outside React Native.
 */
// The core module has no type declarations; see src/qrcode-core.d.ts.
import QRCodeCore from 'qrcode/lib/core/qrcode';

export const QUIET_ZONE = 4;

export type Run = { row: number; col: number; length: number };

/** Dark modules of each row merged into runs. Exported for tests. */
export function qrRuns(text: string): { size: number; runs: Run[] } {
  const { modules } = QRCodeCore.create(text, { errorCorrectionLevel: 'M' });
  const runs: Run[] = [];
  for (let row = 0; row < modules.size; row += 1) {
    let start = -1;
    for (let col = 0; col <= modules.size; col += 1) {
      const dark = col < modules.size && modules.get(row, col);
      if (dark && start === -1) start = col;
      if (!dark && start !== -1) {
        runs.push({ row, col: start, length: col - start });
        start = -1;
      }
    }
  }
  return { size: modules.size, runs };
}
