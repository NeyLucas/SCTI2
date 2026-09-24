import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const AVATAR_COLORS = [
  'bg-red-500', 'bg-orange-500', 'bg-amber-500', 'bg-green-500', 'bg-emerald-500',
  'bg-teal-500', 'bg-cyan-500', 'bg-blue-500', 'bg-indigo-500', 'bg-violet-500',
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
  if (filePath.startsWith('http')) return filePath;
  
  const baseUrl = import.meta.env.VITE_API_URL 
    ? import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '') 
    : (import.meta.env.PROD ? '' : `${window.location.protocol}//${window.location.hostname}:3000`);
    
  return `${baseUrl}${filePath}`;
}

export function getAvatarUrl(avatarPath?: string | null) {
  if (!avatarPath) return undefined;
  return getFileUrl(avatarPath);
}

/**
 * Baixa um arquivo preservando o nome original de exibição,
 * contornando a restrição de cross-origin dos navegadores via Blob URL.
 */
export async function downloadFile(fileUrl?: string | null, fileName?: string | null): Promise<void> {
  if (!fileUrl) return;
  const fullUrl = getFileUrl(fileUrl);
  const targetName = fileName || fileUrl.split(/[/\\]/).pop() || 'download';

  try {
    const response = await fetch(fullUrl);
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
    console.warn('Download via Blob falhou, acionando fallback com Content-Disposition:', error);
    
    // Fallback: anexa os parâmetros download e filename para o backend forçar Content-Disposition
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
