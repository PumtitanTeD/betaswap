/** Best-effort local environment detection for prefilling bug reports. */

export interface DetectedEnvironment {
  os: string;
  browser: string;
  device: string;
}

export function detectEnvironment(): DetectedEnvironment {
  if (typeof navigator === 'undefined') {
    return { os: '', browser: '', device: '' };
  }
  const ua = navigator.userAgent;
  const platform = (navigator as Navigator & { userAgentData?: { platform?: string } })
    .userAgentData?.platform;

  const os = /Windows NT 10/.test(ua)
    ? 'Windows'
    : /Windows/.test(ua)
      ? 'Windows'
      : /Mac OS X/.test(ua)
        ? 'macOS'
        : /Android/.test(ua)
          ? 'Android'
          : /iPhone|iPad|iPod/.test(ua)
            ? 'iOS'
            : /Linux/.test(ua)
              ? 'Linux'
              : (platform ?? 'ไม่ระบุ');

  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\//.test(ua)
      ? 'Opera'
      : /Chrome\//.test(ua)
        ? 'Chrome'
        : /Firefox\//.test(ua)
          ? 'Firefox'
          : /Safari\//.test(ua)
            ? 'Safari'
            : 'เบราว์เซอร์อื่น';

  const device = /Android|iPhone|iPad|iPod|Mobile/.test(ua) ? 'มือถือ / แท็บเล็ต' : 'คอมพิวเตอร์';

  return { os, browser, device };
}
