export type PWAFallbackMode = 'iframe' | 'ios' | 'preview' | 'standard';

export function isPreviewHost(hostname: string): boolean {
  if (!hostname) return false;
  const normalized = hostname.trim().toLowerCase();
  return /^ais-(dev|pre)-[a-z0-9-]+\..*run\.app$/.test(normalized);
}

export function getPWAFallbackMode(opts: {
  isInIframe: boolean;
  isIOS: boolean;
  isPreviewHost: boolean;
}): PWAFallbackMode {
  if (opts.isInIframe) return 'iframe';
  if (opts.isIOS) return 'ios';
  if (opts.isPreviewHost) return 'preview';
  return 'standard';
}
