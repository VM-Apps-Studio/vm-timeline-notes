import { isNative, shareFile } from '../../core/native.js';
// file देना: पहले phone का share, नहीं तो download
export async function giveFile(name, content, type) {
  if (isNative()) return shareFile(name, content);
  const file = new File([content], name, { type });
  if (navigator.canShare?.({ files: [file] })) {
    try { return await navigator.share({ files: [file] }); }
    catch (err) { if (err.name === 'AbortError') throw err; }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}
