import QRCode from 'qrcode';

/** SVG picture of a QR code for the given text. Plain vector markup, a few kilobytes, no image download. */
export async function qrSvg(text: string): Promise<string> {
  return QRCode.toString(text, { type: 'svg', margin: 2, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } });
}
