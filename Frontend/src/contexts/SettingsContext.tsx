import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { api } from '@/lib/api';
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
        if (s.key === 'COMPANY_NAME') setCompanyName(s.value || 'SCTI - Serrana');
        if (s.key === 'SUPPORT_EMAIL') setSupportEmail(s.value);
        if (s.key === 'SUPPORT_PHONE') setSupportPhone(s.value);
        if (s.key === 'BRAND_LOGO') setBrandLogo(s.value);
        if (s.key === 'BRAND_FAVICON') setBrandFavicon(s.value);
        if (s.key === 'MIN_PASSWORD_LENGTH') setMinPasswordLength(parseInt(s.value) || 6);
        if (s.key === 'UPLOAD_LIMIT_MB') setUploadLimitMb(parseInt(s.value) || 5);
      });
    } catch (e) {
      console.error('Erro ao buscar configurações globais', e);
    }
  };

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
