'use client';

import { useState, type ChangeEvent } from 'react';

// Phone cameras often make photos of several MB. Hosting rejects a request that large before
// our code runs, so the form looks stuck. The photo is made smaller on the phone first.
const MAX_SIDE = 960;
const MAX_BYTES = 2 * 1024 * 1024;
const KEEP_BELOW_BYTES = 300 * 1024;

async function shrink(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.8));
  if (!blob) throw new Error('Photo could not be resized');
  return new File([blob], 'photo.jpg', { type: 'image/jpeg' });
}

export function PhotoInput({ name }: { name: string }) {
  const [status, setStatus] = useState('');

  async function onChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.setCustomValidity('');
    setStatus('');
    if (!file || file.size <= KEEP_BELOW_BYTES) return;

    // Blocks the form until the smaller photo is ready.
    input.setCustomValidity('Please wait. Your photo is being made smaller.');
    setStatus('Making your photo smaller…');
    let ready = file;
    try {
      const smaller = await shrink(file);
      if (input.files?.[0] !== file) return; // Another photo was chosen meanwhile.
      if (smaller.size < file.size) {
        const transfer = new DataTransfer();
        transfer.items.add(smaller);
        input.files = transfer.files;
        ready = smaller;
      }
    } catch {
      if (input.files?.[0] !== file) return;
    }
    if (ready.size > MAX_BYTES) {
      const problem = 'This photo is too big. Choose a smaller photo.';
      input.setCustomValidity(problem);
      setStatus(problem);
      return;
    }
    input.setCustomValidity('');
    setStatus(`Photo ready (${Math.ceil(ready.size / 1024)} KB).`);
  }

  return (
    <>
      <input name={name} type="file" accept="image/jpeg,image/png,image/webp" onChange={onChange} />
      <span className="muted" role="status">{status}</span>
    </>
  );
}
