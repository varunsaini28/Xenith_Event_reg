export type Status = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface Registration {
  id: string; user_id: string; event_id: string; name: string; email: string; reg_number: string; phone: string;
  stay_type: string; transaction_id: string; referral: string; payment_s3_key: string; status: Status;
  reject_reason: string | null; qr_token: string | null; checked_in: boolean; checked_in_at: Date | null;
  created_at: Date; updated_at: Date;
}

export interface NewRegistration {
  userId: string; eventId: string; email: string; name: string; regNumber: string; phone: string;
  stayType: string; transactionId: string; referral: string; key: string;
}
