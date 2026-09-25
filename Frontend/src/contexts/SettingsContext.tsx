import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { api } from '@/lib/api';
import { getFileUrl } from '@/lib/utils';
import { getSocket } from '@/lib/socket';

interface SettingsContextData {
  companyName: string;
  supportEmail: string;
  supportPhone: string;
  brandLogo: string | null;
  brandFavicon: string | null;
  minPasswordLength: number;
  uploadLimitMb: number;
  refreshSettings: () => Promise<void>;
}

const SettingsContext = createContext<SettingsContextData>({} as SettingsContextData);

function updateDynamicFavicon(faviconPath?: string | null) {
  // Remove todos os links de favicon existentes para forçar o navegador a invalidar o cache da aba
  const existingLinks = document.querySelectorAll<HTMLLinkElement>("link[rel*='icon']");
  existingLinks.forEach(el => el.remove());

  const link = document.createElement('link');
  link.id = 'dynamic-favicon';
  link.rel = 'shortcut icon';

  if (faviconPath) {
    const fullUrl = getFileUrl(faviconPath);
    const cleanUrl = fullUrl.split('?')[0].toLowerCase();
    if (cleanUrl.endsWith('.jpg') || cleanUrl.endsWith('.jpeg')) {
      link.type = 'image/jpeg';
    } else if (cleanUrl.endsWith('.png')) {
      link.type = 'image/png';
    } else if (cleanUrl.endsWith('.svg')) {
      link.type = 'image/svg+xml';
    } else {
      link.type = 'image/x-icon';
    }
    // Adiciona timestamp para quebrar o cache de favicons do navegador (Chrome/Edge)
    const separator = fullUrl.includes('?') ? '&' : '?';
    link.href = `${fullUrl}${separator}t=${Date.now()}`;
  } else {
    link.type = 'image/x-icon';
    link.href = '/favicon.ico';
  }

  document.head.appendChild(link);
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [companyName, setCompanyName] = useState('SCTI - Serrana');
  const [supportEmail, setSupportEmail] = useState('');
  const [supportPhone, setSupportPhone] = useState('');
  const [brandLogo, setBrandLogo] = useState<string | null>(null);
  const [brandFavicon, setBrandFavicon] = useState<string | null>(null);
  const [minPasswordLength, setMinPasswordLength] = useState(6);
  const [uploadLimitMb, setUploadLimitMb] = useState(5);

  const fetchSettings = async () => {
    try {
      const res = await api.get('/settings/public');
      const data = res.data;
      
      data.forEach((s: any) => {
        if (s.key === 'COMPANY_NAME') {
          const name = s.value || 'SCTI - Serrana';
          setCompanyName(name);
          document.title = name;
        }
        if (s.key === 'SUPPORT_EMAIL') setSupportEmail(s.value);
        if (s.key === 'SUPPORT_PHONE') setSupportPhone(s.value);
        if (s.key === 'BRAND_LOGO') setBrandLogo(s.value);
        if (s.key === 'BRAND_FAVICON') {
          setBrandFavicon(s.value);
          updateDynamicFavicon(s.value);
        }
        if (s.key === 'MIN_PASSWORD_LENGTH') setMinPasswordLength(parseInt(s.value) || 6);
        if (s.key === 'UPLOAD_LIMIT_MB') setUploadLimitMb(parseInt(s.value) || 5);
      });
    } catch (e) {
      console.error('Erro ao buscar configurações globais', e);
    }
  };

  useEffect(() => {
    if (companyName) {
      document.title = companyName;
    }
  }, [companyName]);

  useEffect(() => {
    updateDynamicFavicon(brandFavicon);
  }, [brandFavicon]);

  useEffect(() => {
    fetchSettings();

    const socket = getSocket();
    const handleSettingsUpdated = () => {
      fetchSettings();
    };

    if (socket) {
      socket.on('settings:updated', handleSettingsUpdated);
    }

    return () => {
      if (socket) {
        socket.off('settings:updated', handleSettingsUpdated);
      }
    };
  }, []);

  return (
    <SettingsContext.Provider value={{
      companyName,
      supportEmail,
      supportPhone,
      brandLogo,
      brandFavicon,
      minPasswordLength,
      uploadLimitMb,
      refreshSettings: fetchSettings
    }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext);
}
