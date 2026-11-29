import { z } from 'zod';

export const ProfileUpdateSchema = z.object({
  full_name: z.string().trim().max(100).optional(),
  aadhaar_number: z
    .string()
    .trim()
    .regex(/^(\d{4}\s?){2}\d{4}$/, 'Aadhaar must be a 12-digit number (e.g. 1234 5678 9012 or 123456789012)')
    .optional(),
  date_of_birth: z.string().trim().max(20).optional(),
  email: z.string().trim().email('Invalid email address format').max(100).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^[+]?[0-9\s-]{10,15}$/, 'Invalid phone number format')
    .optional(),
  address_line: z.string().trim().max(200).optional(),
  city: z.string().trim().max(100).optional(),
  state: z.string().trim().max(100).optional(),
  postal_code: z.string().trim().regex(/^\d{5,6}$/, 'Postal code must be 5-6 digits').optional(),

  student_level: z.enum(['pre_matric', 'post_matric']).optional(),
  sats_id: z.string().trim().max(50).optional(),
  sslc_reg_number: z.string().trim().max(50).optional(),
  college_reg_number: z.string().trim().max(50).optional(),
  institution: z.string().trim().max(200).optional(),
  degree: z.string().trim().max(100).optional(),
  branch: z.string().trim().max(100).optional(),
  semester: z.string().trim().max(50).optional(),
  admission_mode: z.string().trim().max(100).optional(),
  residential_status: z.enum(['Day Scholar', 'Hosteller']).optional(),
  hostel_id: z.string().trim().max(50).optional(),

  caste_rd_number: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9]{15}$/, 'Caste RD number must be exactly 15 alphanumeric characters')
    .optional(),
  income_rd_number: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9]{15}$/, 'Income RD number must be exactly 15 alphanumeric characters')
    .optional(),
  e_attestation_number: z.string().trim().max(50).optional(),

  fruits_id: z.string().trim().max(50).optional(),
  nsp_otr_number: z.string().trim().max(50).optional(),
  labour_card_id: z.string().trim().max(50).optional(),
});

export const RegisterSchema = z.object({
  email: z.string().trim().email('Invalid email format').max(100),
  password: z.string().min(8, 'Password must be at least 8 characters long').max(128),
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100).optional(),
});

export const LoginSchema = z.object({
  email: z.string().trim().email('Invalid email format'),
  password: z.string().min(1, 'Password is required'),
});
