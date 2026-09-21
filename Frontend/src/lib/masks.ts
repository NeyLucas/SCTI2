/**
 * SCTI 2 - Utilitários Universais de Máscaras e Validações (Frontend)
 */

// ==========================================
// MÁSCARAS DE ENTRADA (FORMATTERS)
// ==========================================

/**
 * Remove todos os caracteres não numéricos.
 */
export function maskOnlyNumbers(value: string): string {
  if (!value) return '';
  return value.replace(/\D/g, '');
}

/**
 * Máscara para CPF: 000.000.000-00
 */
export function maskCpf(value: string): string {
  if (!value) return '';
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
}

/**
 * Máscara para Telefone / Celular:
 * - 11 dígitos: (00) 00000-0000
 * - 10 dígitos: (00) 0000-0000
 * - <= 4 dígitos: 0000 (Ramal)
 */
export function maskPhone(value: string): string {
  if (!value) return '';
  const digits = value.replace(/\D/g, '').slice(0, 11);

  if (digits.length <= 2) return digits.length > 0 ? `(${digits}` : '';
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
}

/**
 * Máscara monetária em Reais: R$ 0,00
 */
export function maskCurrency(value: string | number): string {
  if (value === undefined || value === null || value === '') return '';
  
  let digits: string;
  if (typeof value === 'number') {
    digits = Math.round(value * 100).toString();
  } else {
    digits = value.toString().replace(/\D/g, '');
  }

  if (!digits || digits === '0') return 'R$ 0,00';
  
  const numValue = parseInt(digits, 10) / 100;
  return numValue.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Extrai o valor numérico (float) de uma string monetária ou com máscara.
 */
export function parseCurrency(value: string | number): number {
  if (typeof value === 'number') return value;
  if (!value) return 0;
  const clean = value.toString().replace(/[^\d,-]/g, '').replace(',', '.');
  const parsed = parseFloat(clean);
  return isNaN(parsed) ? 0 : parsed;
}

/**
 * Máscara para Endereço IPv4: 0.0.0.0 até 255.255.255.255
 * Permite apenas números e pontos, com no máximo 3 dígitos por bloco.
 */
export function maskIp(value: string): string {
  if (!value) return '';
  // Permite números e pontos
  const clean = value.replace(/[^0-9.]/g, '');
  const parts = clean.split('.');

  // Limita a 4 octetos e cada octeto a no máximo 3 dígitos
  const formattedParts = parts.slice(0, 4).map((p) => {
    const num = p.slice(0, 3);
    return num;
  });

  return formattedParts.join('.');
}

/**
 * Máscara para MAC Address: AA:BB:CC:DD:EE:FF
 */
export function maskMac(value: string): string {
  if (!value) return '';
  const hex = value.replace(/[^0-9A-Fa-f]/g, '').slice(0, 12).toUpperCase();
  const parts: string[] = [];
  for (let i = 0; i < hex.length; i += 2) {
    parts.push(hex.slice(i, i + 2));
  }
  return parts.join(':');
}

/**
 * Aplica máscara genérica baseada em tipo.
 */
export function applyMask(
  value: string,
  maskType?: 'cpf' | 'phone' | 'currency' | 'numeric' | 'ip' | 'mac' | ((val: string) => string)
): string {
  if (!maskType) return value;
  if (typeof maskType === 'function') return maskType(value);

  switch (maskType) {
    case 'cpf':
      return maskCpf(value);
    case 'phone':
      return maskPhone(value);
    case 'currency':
      return maskCurrency(value);
    case 'numeric':
      return maskOnlyNumbers(value);
    case 'ip':
      return maskIp(value);
    case 'mac':
      return maskMac(value);
    default:
      return value;
  }
}

// ==========================================
// VALIDAÇÕES BOOLEANAS (VALIDATORS)
// ==========================================

/**
 * Valida se um CPF é matematicamente válido pelos dígitos verificadores oficiais.
 */
export function isValidCpf(cpf: string): boolean {
  if (!cpf) return false;
  const digits = cpf.replace(/\D/g, '');

  if (digits.length !== 11) return false;

  // Rejeita sequências de dígitos todos iguais (00000000000, 11111111111, etc.)
  if (/^(\d)\1{10}$/.test(digits)) return false;

  // Validação do 1º dígito verificador
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += parseInt(digits.charAt(i), 10) * (10 - i);
  }
  let rev = 11 - (sum % 11);
  if (rev === 10 || rev === 11) rev = 0;
  if (rev !== parseInt(digits.charAt(9), 10)) return false;

  // Validação do 2º dígito verificador
  sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += parseInt(digits.charAt(i), 10) * (11 - i);
  }
  rev = 11 - (sum % 11);
  if (rev === 10 || rev === 11) rev = 0;
  if (rev !== parseInt(digits.charAt(10), 10)) return false;

  return true;
}

/**
 * Validação de formato de E-mail.
 */
export function isValidEmail(email: string): boolean {
  if (!email) return false;
  const regex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  return regex.test(email.trim());
}

/**
 * Validação de Telefone / Celular ou Ramal.
 */
export function isValidPhone(phone: string): boolean {
  if (!phone) return false;
  const digits = phone.replace(/\D/g, '');
  // Ramais possuem de 2 a 6 dígitos; telefones com DDD possuem 10 ou 11 dígitos
  if (digits.length >= 2 && digits.length <= 6) return true;
  if (digits.length === 10 || digits.length === 11) {
    const ddd = parseInt(digits.slice(0, 2), 10);
    return ddd >= 11 && ddd <= 99;
  }
  // Telefone + ramal: 12 a 17 dígitos
  if (digits.length >= 12 && digits.length <= 17) {
    const ddd = parseInt(digits.slice(0, 2), 10);
    return ddd >= 11 && ddd <= 99;
  }
  return false;
}

export function isValidPhoneOrRamal(value: string): boolean {
  return isValidPhone(value);
}

/**
 * Validação de Endereço IPv4.
 */
export function isValidIp(ip: string): boolean {
  if (!ip) return false;
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return false;

  for (const part of parts) {
    if (!/^\d+$/.test(part)) return false;
    const num = parseInt(part, 10);
    if (num < 0 || num > 255) return false;
    // Evita octetos com zeros à esquerda inválidos como "01" (exceto "0")
    if (part.length > 1 && part.startsWith('0')) return false;
  }
  return true;
}

/**
 * Validação de Endereço MAC.
 */
export function isValidMac(mac: string): boolean {
  if (!mac) return false;
  const regex = /^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$/;
  return regex.test(mac.trim());
}

/**
 * Validação de URL (HTTP, HTTPS ou intranet).
 */
export function isValidUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
