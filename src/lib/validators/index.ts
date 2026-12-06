import { z } from 'zod';

export const signUpSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email address required'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  sponsorCode: z.string().trim().max(20).optional().or(z.literal('')),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email address required'),
  password: z.string().min(1, 'Password is required'),
});

export const depositSchema = z.object({
  amount: z.coerce.number().positive('Deposit amount must be positive').max(10000000),
  userNotes: z.string().trim().max(500).optional(),
});

export const bindAddressSchema = z.object({
  withdrawalAddress: z.string().trim().min(6, 'Enter a valid payout address').max(200),
});

export const withdrawalSchema = z.object({
  amount: z.coerce.number().positive('Withdrawal amount must be positive'),
});

export const stakingPurchaseSchema = z.object({
  usdAmount: z.coerce.number().positive('Staking amount must be positive'),
});

export const createInvestmentSchema = z.object({
  planId: z.string().uuid('Invalid investment plan'),
  amount: z.coerce.number().positive('Investment amount must be positive'),
});

export const adminPlanSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).default(''),
  duration_days: z.coerce.number().int().min(1).max(3650),
  daily_return_pct: z.coerce.number().positive().max(100),
  min_amount: z.coerce.number().positive(),
  max_amount: z.coerce.number().positive(),
  is_active: z.boolean().default(true),
});
