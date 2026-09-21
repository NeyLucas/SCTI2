/**
 * SCTI 2 - Utilitários Universais de Validações (Backend)
 */

/**
 * Remove todos os caracteres não numéricos.
 */
export function cleanDigits(value: any): string {
  if (!value) return '';
  return String(value).replace(/\D/g, '');
}

/**
 * Valida se um CPF é matematicamente válido pelos dígitos verificadores oficiais.
 */
export function isValidCpf(cpf: any): boolean {
  if (!cpf) return false;
  const digits = cleanDigits(cpf);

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
export function isValidEmail(email: any): boolean {
  if (!email || typeof email !== 'string') return false;
  const regex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  return regex.test(email.trim());
}

/**
 * Validação de Telefone / Celular ou Ramal.
 */
export function isValidPhone(phone: any): boolean {
  if (!phone) return false;
  const digits = cleanDigits(phone);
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

export function isValidPhoneOrRamal(value: any): boolean {
  return isValidPhone(value);
}

/**
 * Validação de Endereço IPv4.
 */
export function isValidIp(ip: any): boolean {
  if (!ip || typeof ip !== 'string') return false;
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return false;

  for (const part of parts) {
    if (!/^\d+$/.test(part)) return false;
    const num = parseInt(part, 10);
    if (num < 0 || num > 255) return false;
    if (part.length > 1 && part.startsWith('0')) return false;
  }
  return true;
}

/**
 * Validação de Endereço MAC.
 */
export function isValidMac(mac: any): boolean {
  if (!mac || typeof mac !== 'string') return false;
  const regex = /^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$/;
  return regex.test(mac.trim());
}

/**
 * Validação de URL (HTTP, HTTPS ou intranet).
 */
export function isValidUrl(url: any): boolean {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Valida se um valor é um número inteiro válido (e opcionalmente dentro de um intervalo).
 */
export function isValidInteger(val: any, min?: number, max?: number): boolean {
  if (val === undefined || val === null || val === '') return false;
  const num = Number(val);
  if (!Number.isInteger(num)) return false;
  if (min !== undefined && num < min) return false;
  if (max !== undefined && num > max) return false;
  return true;
}
