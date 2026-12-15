import { Comic } from '../types';

const PROXY_DOMAINS = ['hovistocose.it', 'panini.it', 'saldapress.com', 'starcomics.com'];

function needsImageProxy(url: string): boolean {
  const lower = url.toLowerCase();
  return PROXY_DOMAINS.some((domain) => lower.includes(domain));
}

export function getComicCoverUrl(comic: Comic | { local_cover_path?: string; cover_url?: string }): string | null {
  if (comic.local_cover_path && comic.local_cover_path.trim()) {
    return comic.local_cover_path;
  }
  if (comic.cover_url && comic.cover_url.trim()) {
    const url = comic.cover_url.trim();
    if (url.startsWith('/uploads') || url.startsWith('/api/proxy/image') || url.startsWith('data:')) {
      return url;
    }
    if (needsImageProxy(url)) {
      return `/api/proxy/image?url=${encodeURIComponent(url)}`;
    }
    return url;
  }
  return null;
}

/**
 * Fallback automatico in caso di errore di caricamento immagine (es. disco effimero Render riavviato
 * o blocco hotlink di un editore). Tenta il proxy backend con header Referer adeguato.
 */
export function handleCoverError(
  e: React.SyntheticEvent<HTMLImageElement, Event>,
  comic?: { cover_url?: string; local_cover_path?: string } | null,
  onFinalFail?: () => void
) {
  const img = e.currentTarget;
  const currentSrc = img.src;

  if (img.dataset.failedOnce === 'true') {
    if (onFinalFail) onFinalFail();
    else img.style.display = 'none';
    return;
  }

  if (comic && comic.cover_url && comic.cover_url.trim()) {
    const rawUrl = comic.cover_url.trim();
    const proxiedUrl = `/api/proxy/image?url=${encodeURIComponent(rawUrl)}`;
    const fallbackUrl = needsImageProxy(rawUrl)
      ? proxiedUrl
      : (currentSrc.includes('/api/proxy/image') ? rawUrl : proxiedUrl);

    if (!currentSrc.includes(fallbackUrl) && !currentSrc.endsWith(rawUrl)) {
      img.dataset.failedOnce = 'true';
      img.src = fallbackUrl;
      return;
    }
  }

  img.dataset.failedOnce = 'true';
  if (onFinalFail) onFinalFail();
  else img.style.display = 'none';
}
