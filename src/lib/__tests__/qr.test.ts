import QRCodeCore from 'qrcode/lib/core/qrcode';

import { qrRuns } from '@/lib/qr';

const LINK = 'pawportal://check-in?clinic=clinic-1';

describe('qrRuns', () => {
  it('covers exactly the dark modules of the encoded symbol, without overlap', () => {
    const { modules } = QRCodeCore.create(LINK, { errorCorrectionLevel: 'M' });
    const { size, runs } = qrRuns(LINK);
    expect(size).toBe(modules.size);

    const drawn = new Set<string>();
    for (const run of runs) {
      for (let c = run.col; c < run.col + run.length; c += 1) {
        const key = `${run.row},${c}`;
        expect(drawn.has(key)).toBe(false);
        drawn.add(key);
      }
    }
    let dark = 0;
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (modules.get(r, c)) {
          dark += 1;
          expect(drawn.has(`${r},${c}`)).toBe(true);
        }
      }
    }
    expect(drawn.size).toBe(dark);
  });

  it('merges neighbours into runs (far fewer views than modules)', () => {
    const { runs } = qrRuns(LINK);
    const modulesDrawn = runs.reduce((sum, r) => sum + r.length, 0);
    expect(runs.length).toBeLessThan(modulesDrawn * 0.7);
  });

  it('has the three finder patterns in their corners', () => {
    const { size, runs } = qrRuns(LINK);
    const starts = (row: number) => runs.filter((r) => r.row === row).map((r) => [r.col, r.length]);
    // Top row of each finder is a run of 7 dark modules.
    expect(starts(0)).toEqual(expect.arrayContaining([[0, 7], [size - 7, 7]]));
    expect(starts(size - 7)).toEqual(expect.arrayContaining([[0, 7]]));
  });
});
