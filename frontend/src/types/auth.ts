export type UserType = 'patient' | 'caregiver';

export type LoginRequest = { phone: string; password: string };

export type SignupRequest = LoginRequest & { name: string } & (
  | { user_type: 'patient'; birth_date: string }
  | { user_type: 'caregiver'; birth_date?: string | null }
);

export type RefreshRequest = { refresh_token: string };
export type RefreshResponse = { data: { access_token: string } };

export type Session = {
  access_token: string;
  refresh_token: string;
  user_type: UserType;
};

export type AuthResponse = { data: Session };
