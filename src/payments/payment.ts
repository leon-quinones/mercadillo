export const paymentOptions = [
  { id: 'card', label: 'Tarjeta de crédito', icon: '💳' },
  { id: 'bre', label: 'Bre-B', icon: '⚡' },
  { id: 'banco', label: 'Bancolombia', icon: '🏦' },
] as const;

export const installments = [1, 3, 6, 12] as const;
export const documentTypes = [
  { id: 'CC', label: 'Cédula de ciudadanía' },
  { id: 'CE', label: 'Cédula de extranjería' },
  { id: 'NIT', label: 'NIT' },
] as const;

export const demo = {
  card: { number: '4111 1111 1111 1111', holder: 'Titular de prueba', cvc: '123' },
  bre: [
    { label: 'Celular', key: '3001234567' },
    { label: 'Correo electrónico', key: 'pagos@example.test' },
    { label: 'Documento', key: '1020304050' },
  ],
  banco: { document: '1020304050' },
} as const;

export type PaymentMethod = (typeof paymentOptions)[number]['id'];
export type PaymentRequest =
  | { method: 'card'; number: string; holder: string; expiration: string; cvc: string; installments: number }
  | { method: 'bre'; key: string }
  | { method: 'banco'; documentType: string; document: string };

export class InvalidPayment extends Error {}

export const digits = (value: string) => value.replace(/[\s-]/g, '');

export function validExpiration(value: string, now = new Date()): boolean {
  const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const year = 2000 + Number(match[2]);
  return year * 12 + Number(match[1]) >= now.getFullYear() * 12 + now.getMonth() + 1;
}

export const validCardNumber = (value: string) => digits(value) === digits(demo.card.number);
export const validHolder = (value: string) => value.trim().toLowerCase() === demo.card.holder.toLowerCase();
export const validCvc = (value: string) => value.trim() === demo.card.cvc;
export const validInstallments = (value: number) => installments.some(option => option === value);
export const validBreKey = (value: string) => demo.bre.some(option => option.key === value.trim().toLowerCase());
export const validDocumentType = (value: string) => documentTypes.some(option => option.id === value);
export const validDocument = (value: string) => value.trim() === demo.banco.document;
