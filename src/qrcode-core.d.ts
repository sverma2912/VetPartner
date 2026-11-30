// Types for the one function used from the qrcode package's encoder core.
declare module 'qrcode/lib/core/qrcode' {
  type BitMatrix = { size: number; data: Uint8Array; get(row: number, col: number): boolean };
  const QRCodeCore: {
    create(
      text: string,
      options?: { errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H' },
    ): { modules: BitMatrix; version: number };
  };
  export default QRCodeCore;
}
