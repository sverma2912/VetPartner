/**
 * A QR code drawn with plain Views, so there's no native module or SVG library.
 *
 * The encoding comes from the `qrcode` package's core (pure JS). Each row's dark
 * modules are merged into horizontal runs, so a typical code is a few hundred
 * Views rather than a thousand.
 *
 * Always dark on white, in dark mode too: many scanners can't read inverted codes.
 * The quiet zone (a 4-module white border) is part of the QR spec, not decoration.
 */
import { StyleSheet, View } from 'react-native';

import { QUIET_ZONE, qrRuns } from '@/lib/qr';

export function QrCode({ value, size = 220, label }: { value: string; size?: number; label: string }) {
  const { size: count, runs } = qrRuns(value);
  const total = count + QUIET_ZONE * 2;
  // Whole pixels per module keeps edges crisp, which helps scanners.
  const module = Math.max(2, Math.floor(size / total));
  const side = module * total;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={[styles.frame, { width: side, height: side }]}>
      {runs.map((run) => (
        <View
          key={`${run.row}-${run.col}`}
          style={[
            styles.module,
            {
              top: (run.row + QUIET_ZONE) * module,
              left: (run.col + QUIET_ZONE) * module,
              width: run.length * module,
              height: module,
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { backgroundColor: '#ffffff', borderRadius: 8, alignSelf: 'center' },
  module: { position: 'absolute', backgroundColor: '#000000' },
});
