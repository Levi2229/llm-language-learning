const AUDIO_MIME = /^audio\//i;

/**
 * Build a Blob with a reliable audio/* type for object URLs.
 * Uses arrayBuffer() so binary is preserved end-to-end (Vite proxy + fetch).
 */
export async function audioBlobFromResponse(res: Response): Promise<Blob> {
  const headerMime = (res.headers.get("content-type") ?? "").split(";")[0].trim();
  const buf = await res.arrayBuffer();
  const chosen =
    (headerMime && AUDIO_MIME.test(headerMime) ? headerMime : "") || "audio/wav";
  return new Blob([buf], { type: chosen });
}

/** Read a blob: URL into base64 for persisting on an entry. */
export async function audioBlobUrlToBase64Parts(
  blobUrl: string,
): Promise<{ base64: string; mimeType: string }> {
  const res = await fetch(blobUrl);
  const blob = await res.blob();
  const mimeType = (blob.type && AUDIO_MIME.test(blob.type) ? blob.type : "") || "audio/wav";
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const chunk = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return { base64: btoa(binary), mimeType };
}
