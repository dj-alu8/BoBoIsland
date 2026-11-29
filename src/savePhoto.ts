// Getting a memory photo out of the browser and onto the device.
// Phones: system share sheet (→「儲存影像」into the photo library).
// Desktop: a normal file download.
// Anything else (e.g. iPhone home-screen mode): a big image to long-press and save.
import type { Photo } from './storage';
import { formatDate } from './photo/polaroid';

export interface PreparedPhoto {
  file: File;
  url: string;
}

const isPhone = () => window.matchMedia('(pointer: coarse)').matches;

export function photoFileName(p: Photo) {
  return `泡泡島兜風日-草莓野餐-${formatDate(p.createdAt).replace(/\//g, '')}.png`;
}

/** Upscale ×4 with crisp pixels. Done ahead of the tap so the tap handler stays synchronous. */
export function preparePhoto(p: Photo): Promise<PreparedPhoto> {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => {
      const f = 4;
      const c = document.createElement('canvas');
      c.width = im.width * f;
      c.height = im.height * f;
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(im, 0, 0, c.width, c.height);
      c.toBlob((blob) => {
        if (!blob) return reject(new Error('toBlob failed'));
        const file = new File([blob], photoFileName(p), { type: 'image/png' });
        resolve({ file, url: URL.createObjectURL(blob) });
      }, 'image/png');
    };
    im.onerror = reject;
    im.src = p.dataURL;
  });
}

/** Must be called directly from the tap/click so the browser treats it as a user action. */
export function savePhoto(prep: PreparedPhoto) {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (isPhone() && nav.share && nav.canShare?.({ files: [prep.file] })) {
    nav.share({ files: [prep.file], title: '泡泡島兜風日' }).catch((e: DOMException) => {
      if (e?.name !== 'AbortError') showLongPress(prep);
    });
    return;
  }
  if (isPhone()) {
    showLongPress(prep);
    return;
  }
  const a = document.createElement('a');
  a.href = prep.url;
  a.download = prep.file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** Fallback: show the photo as a real <img> so the phone's long-press "save image" works. */
function showLongPress(prep: PreparedPhoto) {
  const wrap = document.createElement('div');
  wrap.style.cssText =
    'position:fixed;inset:0;z-index:20;background:rgba(90,70,80,.85);display:flex;flex-direction:column;' +
    'align-items:center;justify-content:center;gap:12px;font-family:Cubic11,sans-serif;color:#fff;font-size:18px;' +
    'touch-action:auto;-webkit-user-select:auto;user-select:auto;';
  const img = document.createElement('img');
  img.src = prep.url;
  img.alt = prep.file.name;
  img.style.cssText = 'max-width:90vw;max-height:70vh;image-rendering:pixelated;-webkit-touch-callout:default;border-radius:4px;';
  const hint = document.createElement('div');
  hint.textContent = '長按照片 →「儲存影像」或「加入照片」';
  const close = document.createElement('button');
  close.textContent = '關閉';
  close.style.cssText = 'font:inherit;padding:6px 24px;border-radius:10px;border:2px solid #5a4650;background:#fff8ee;color:#5a4650;';
  close.onclick = () => wrap.remove();
  wrap.append(img, hint, close);
  document.body.appendChild(wrap);
}
