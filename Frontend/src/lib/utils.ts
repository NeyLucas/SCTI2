import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { toast } from "sonner"
import { useAuth } from "@/store/useAuth"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const AVATAR_COLORS = [
  'bg-red-600', 'bg-orange-600', 'bg-amber-600', 'bg-green-600', 'bg-emerald-600',
  'bg-teal-600', 'bg-cyan-600', 'bg-blue-600', 'bg-sky-600', 'bg-slate-600',
];

export function getAvatarColor(name: string = "") {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % AVATAR_COLORS.length;
  return AVATAR_COLORS[index];
}

export function getFileUrl(filePath?: string | null): string {
  if (!filePath) return '';
  if (filePath.startsWith('http') || filePath.startsWith('blob:') || filePath.startsWith('data:')) return filePath;
  
  const baseUrl = import.meta.env.VITE_API_URL 
    ? import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '') 
    : (import.meta.env.PROD ? '' : `${window.location.protocol}//${window.location.hostname}:3000`);
    
  return `${baseUrl}${filePath}`;
}

export function getAvatarUrl(avatarPath?: string | null) {
  if (!avatarPath) return undefined;
  return getFileUrl(avatarPath);
}

export function isProtectedUploadUrl(filePath?: string | null): boolean {
  if (!filePath) return false;
  const normalized = filePath.replace(/\\/g, '/').toLowerCase();
  return normalized.includes('/uploads/terms/') || normalized.includes('/uploads/contracts/');
}

/**
 * Baixa um arquivo preservando o nome original de exibição,
 * enviando o token JWT quando aplicável e contornando cross-origin via Blob URL.
 */
export async function downloadFile(fileUrl?: string | null, fileName?: string | null): Promise<void> {
  if (!fileUrl) return;
  const fullUrl = getFileUrl(fileUrl);
  const targetName = fileName || fileUrl.split(/[/\\]/).pop() || 'download';
  const protectedUpload = isProtectedUploadUrl(fileUrl);
  const token = useAuth.getState().token;

  try {
    const response = await fetch(fullUrl, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (!response.ok) throw new Error(`Falha HTTP ${response.status} ao baixar arquivo`);
    
    const blob = await response.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = targetName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    setTimeout(() => {
      window.URL.revokeObjectURL(blobUrl);
    }, 1000);
  } catch (error) {
    if (protectedUpload) {
      toast.error('Você não tem permissão ou ocorreu um erro ao baixar este documento.');
      return;
    }

    console.warn('Download via Blob falhou, acionando fallback com Content-Disposition:', error);
    
    // Fallback para uploads não protegidos: anexa os parâmetros download e filename para Content-Disposition
    const urlObj = new URL(fullUrl, window.location.origin);
    urlObj.searchParams.set('download', 'true');
    urlObj.searchParams.set('filename', targetName);

    const link = document.createElement('a');
    link.href = urlObj.toString();
    link.download = targetName;
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}
