import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { api } from '@/lib/api';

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
          setCompanyName(s.value || 'SCTI - Serrana');
          document.title = 'SCTI - Serrana';
        }
        if (s.key === 'SUPPORT_EMAIL') setSupportEmail(s.value);
        if (s.key === 'SUPPORT_PHONE') setSupportPhone(s.value);
        if (s.key === 'BRAND_LOGO') setBrandLogo(s.value);
        if (s.key === 'BRAND_FAVICON') {
          setBrandFavicon(s.value);
          // Atualizar o favicon do HTML dinamicamente
          if (s.value) {
            let link: HTMLLinkElement | null = document.querySelector("link[rel~='icon']");
            if (!link) {
              link = document.createElement('link');
              link.rel = 'icon';
              document.getElementsByTagName('head')[0].appendChild(link);
            }
            link.href = `${api.defaults.baseURL?.replace('/api', '') || 'http://localhost:3000'}${s.value}`;
          }
        }
        if (s.key === 'MIN_PASSWORD_LENGTH') setMinPasswordLength(parseInt(s.value) || 6);
        if (s.key === 'UPLOAD_LIMIT_MB') setUploadLimitMb(parseInt(s.value) || 5);
      });
    } catch (e) {
      console.error('Erro ao buscar configurações globais', e);
    }
  };

  useEffect(() => {
    fetchSettings();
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
