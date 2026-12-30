export interface EventRow {
  id: string; name: string; description: string | null; date: Date; venue: string;
  price: number; registration_open: boolean; payment_info: string | null;
}
