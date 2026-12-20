# app/js/vendor/ean.js

In an empty folder: `npm i @zxing/library@0.21.3 esbuild`, save the code below as `entry.js`, then
`npx esbuild entry.js --bundle --minify --format=esm --outfile=ean.js` and put the licence comment back on top.

```js
import MultiFormatUPCEANReader from './node_modules/@zxing/library/esm/core/oned/MultiFormatUPCEANReader.js';
import BinaryBitmap from './node_modules/@zxing/library/esm/core/BinaryBitmap.js';
import HybridBinarizer from './node_modules/@zxing/library/esm/core/common/HybridBinarizer.js';
import GlobalHistogramBinarizer from './node_modules/@zxing/library/esm/core/common/GlobalHistogramBinarizer.js';
import RGBLuminanceSource from './node_modules/@zxing/library/esm/core/RGBLuminanceSource.js';
import DecodeHintType from './node_modules/@zxing/library/esm/core/DecodeHintType.js';
const hints = new Map([[DecodeHintType.TRY_HARDER, true]]);
const reader = new MultiFormatUPCEANReader(hints);
/** lum: Uint8ClampedArray of grey values. Returns the digits or null (check digit verified by the reader). */
export function decodeLum(lum, w, h) {
  for (const B of [GlobalHistogramBinarizer, HybridBinarizer]) {
    try { return reader.decode(new BinaryBitmap(new B(new RGBLuminanceSource(lum, w, h))), hints).getText(); } catch (e) { /* nothing readable in this frame */ }
  }
  return null;
}
```
