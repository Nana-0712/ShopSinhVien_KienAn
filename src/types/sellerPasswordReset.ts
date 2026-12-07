export type StaffResetStatus = 'pending' | 'approved' | 'rejected' | 'completed';

export interface StaffPasswordResetRequest {
  id: string;
  identifierEntered: string;
  requesterNote?: string;
  status: StaffResetStatus;
  staffUid?: string;
  staffCode?: string;
  staffName?: string;
  staffRole?: string;
  registeredBy?: 'phone' | 'gmail' | string;
  verifiedEmail?: string;
  verifiedPhone?: string;
  deliveryChannel?: 'gmail' | 'phone';
  deliveryTarget?: string;
  resetToken?: string;
  resetTokenExpiresAt?: string;
  resetUrl?: string;
  simulatedDelivery?: {
    channel: 'gmail' | 'phone';
    target: string;
    subject?: string;
    message: string;
    resetUrl: string;
    sentAt: string;
  };
  approvedBy?: string;
  approvedAt?: string;
  rejectedBy?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  completedAt?: string;
  usedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export type SellerForgotFlowState =
  | { stage: 'input' }
  | {
      stage: 'admin_verify_otp';
      adminUid?: string;
      adminName: string;
      adminEmail: string;
      adminPhone: string;
      channel: 'email' | 'phone';
      target: string;
      otpExpiresAt: number;
      resendAvailableAt: number;
      simulatedNotice?: {
        channel: 'email' | 'phone';
        target: string;
        code: string;
        message: string;
      } | null;
      resetEmailTriggered?: boolean;
    }
  | {
      stage: 'admin_new_password';
      adminUid?: string;
      adminEmail: string;
      adminPhone: string;
      verifiedChannel: 'email' | 'phone';
      verifiedAt: number;
    }
  | {
      stage: 'admin_done';
      loginIdentifier: string;
      message: string;
    }
  | {
      stage: 'staff_pending_approval';
      requestId: string;
      identifierEntered: string;
      requestDoc?: StaffPasswordResetRequest | null;
    }
  | {
      stage: 'staff_new_password';
      requestId: string;
      resetToken: string;
      staffUid?: string;
      staffName?: string;
      staffCode?: string;
      verifiedEmail?: string;
      verifiedPhone?: string;
      loginIdentifier: string;
    }
  | {
      stage: 'staff_done';
      loginIdentifier: string;
      message: string;
    };
