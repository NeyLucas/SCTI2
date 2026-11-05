/**
 * Utilitário para parsing defensivo de datas no backend (evitando o bug de regressão de fuso horário UTC-3).
 * Strings como "YYYY-MM-DD" em ECMAScript são tratadas como UTC 00:00:00, o que no Brasil (UTC-3)
 * recua 3 horas e vira 21:00 do dia anterior.
 */
export function parseLocalDate(dateInput: any): Date {
  if (!dateInput) return new Date();
  if (dateInput instanceof Date) return dateInput;
  const str = String(dateInput).trim();
  if (!str) return new Date();

  // YYYY-MM-DD (apenas data: preserva o dia no fuso local combinando com o horário atual)
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [y, m, d] = str.split('-').map(Number);
    const now = new Date();
    return new Date(y, m - 1, d, now.getHours(), now.getMinutes(), now.getSeconds());
  }

  // YYYY-MM-DDTHH:mm ou YYYY-MM-DDTHH:mm:ss
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(str)) {
    const [datePart, timePart] = str.split('T');
    const [y, m, d] = datePart.split('-').map(Number);
    const timePieces = timePart.replace('Z', '').split(':').map(Number);
    return new Date(y, m - 1, d, timePieces[0] || 0, timePieces[1] || 0, timePieces[2] || 0);
  }

  // DD/MM/YYYY
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) {
    const [d, m, y] = str.split('/').map(Number);
    const now = new Date();
    return new Date(y, m - 1, d, now.getHours(), now.getMinutes(), now.getSeconds());
  }

  const parsed = new Date(str);
  return isNaN(parsed.getTime()) ? new Date() : parsed;
}
