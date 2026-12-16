/**
 * Normalizes task attachment and media image URLs for NextUp web frontend.
 * Ensures images resolve correctly through the reverse-proxied /nextup/api/media/ endpoint,
 * preventing 404s or index.html fallback from SPA routing.
 */
export function getCleanMediaUrl(rawUrl?: string | null): string {
  if (!rawUrl) return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';

  // Data URIs and blob URLs are already local and complete
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return trimmed;
  }

  // Already a complete correct API media URL
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    if (trimmed.includes('/nextup/api/media/')) {
      return trimmed.replace('http://', 'https://');
    }
  }

  // Extract relative file path after /media/
  let subPath = trimmed;
  if (subPath.includes('/media/')) {
    subPath = subPath.substring(subPath.indexOf('/media/') + '/media/'.length);
  } else if (subPath.startsWith('/')) {
    subPath = subPath.substring(1);
  }

  if (typeof window !== 'undefined') {
    const origin = window.location.origin;
    const isNextup = window.location.pathname.startsWith('/nextup');
    const prefix = isNextup ? '/nextup/api/media/' : '/api/media/';
    return `${origin}${prefix}${subPath}`;
  }

  return `https://www.rguedu.in/nextup/api/media/${subPath}`;
}

export function isDocumentAttachmentFile(file: File): boolean {
  const lowerName = file.name.toLowerCase();
  return (
    file.type === 'application/pdf' ||
    lowerName.endsWith('.pdf') ||
    lowerName.endsWith('.xlsx') ||
    lowerName.endsWith('.xls') ||
    lowerName.endsWith('.csv') ||
    lowerName.endsWith('.pptx') ||
    lowerName.endsWith('.ppt') ||
    file.type.includes('presentation') ||
    file.type.includes('powerpoint') ||
    file.type.includes('spreadsheet') ||
    file.type.includes('excel')
  );
}

/**
 * Reads an attachment file to a Data URI and downscales images onto a white-backed
 * canvas before JPEG export so PNG transparency and blank canvases never produce solid black images.
 */
export function readAttachmentFileAsDataUrl(
  file: File,
  maxDim = 1400,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve, reject) => {
    const isDoc = isDocumentAttachmentFile(file);
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Failed to read file ${file.name}`));

    if (isDoc) {
      reader.onload = () => resolve(reader.result as string);
      reader.readAsDataURL(file);
      return;
    }

    reader.onload = () => {
      const rawDataUrl = reader.result as string;
      const img = new window.Image();
      img.onload = () => {
        const naturalW = img.naturalWidth || img.width;
        const naturalH = img.naturalHeight || img.height;
        if (!naturalW || !naturalH) {
          resolve(rawDataUrl);
          return;
        }
        const canvas = document.createElement('canvas');
        let width = naturalW;
        let height = naturalH;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL('image/jpeg', quality);
          resolve(compressed && compressed.startsWith('data:image/') ? compressed : rawDataUrl);
        } else {
          resolve(rawDataUrl);
        }
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}
