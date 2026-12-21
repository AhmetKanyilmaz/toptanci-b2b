export const IS_STATIC_DEMO = process.env.NEXT_PUBLIC_STATIC_DEMO === 'true';
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || '';

export type DemoSession = {
  authenticated: boolean;
  role: 'admin' | 'customer' | null;
  username: string | null;
};

const DEMO_SESSION_KEY = 'toptancim-demo-session-v1';

export function withBasePath(url: string): string {
  if (!url || !BASE_PATH) return url;
  if (url.startsWith('/') && !url.startsWith(`${BASE_PATH}/`)) {
    return `${BASE_PATH}${url}`;
  }
  return url;
}

export function getDemoSession(): DemoSession {
  if (typeof window === 'undefined') {
    return { authenticated: false, role: null, username: null };
  }
  try {
    const raw = window.localStorage.getItem(DEMO_SESSION_KEY);
    if (!raw) return { authenticated: false, role: null, username: null };
    const parsed = JSON.parse(raw) as Partial<DemoSession>;
    if (parsed.authenticated && (parsed.role === 'admin' || parsed.role === 'customer')) {
      return {
        authenticated: true,
        role: parsed.role,
        username: parsed.username ?? parsed.role,
      };
    }
  } catch {
    // Ignore storage errors
  }
  return { authenticated: false, role: null, username: null };
}

export function loginDemoSession(username: string, password: string): DemoSession | null {
  const normalized = username.trim().toLowerCase();
  let session: DemoSession | null = null;
  if (normalized === 'admin' && password === 'admin123') {
    session = { authenticated: true, role: 'admin', username: 'admin' };
  } else if (normalized === 'musteri' && password === 'musteri123') {
    session = { authenticated: true, role: 'customer', username: 'musteri' };
  }
  if (session && typeof window !== 'undefined') {
    window.localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(session));
  }
  return session;
}

export function logoutDemoSession(): void {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(DEMO_SESSION_KEY);
  }
}

const ALLOWED_DEMO_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);
const MAX_DEMO_IMAGE_BYTES = 5 * 1024 * 1024;

export function readFileAsDataUrl(file: File): Promise<string> {
  if (!ALLOWED_DEMO_IMAGE_TYPES.has(file.type.toLowerCase())) {
    return Promise.reject(new Error('Sadece JPG, PNG, WebP veya GIF görselleri yüklenebilir.'));
  }
  if (file.size <= 0 || file.size > MAX_DEMO_IMAGE_BYTES) {
    return Promise.reject(new Error('Görsel boyutu 1 bayt ile 5 MB arasında olmalıdır.'));
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:image/')) {
        resolve(reader.result);
      } else {
        reject(new Error('Görsel okunamadı'));
      }
    };
    reader.onerror = () => reject(new Error('Görsel okunamadı'));
    reader.readAsDataURL(file);
  });
}
