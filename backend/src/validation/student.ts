import { z } from 'zod';
import { normalizePhilippineMobile } from '../utils/philippine-phone.js';

const optionalText = (max: number) => z.string().trim().max(max).nullish().transform(value => value || null);
const dateValue = z.string().trim().refine(value => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value && date <= new Date();
}, 'Enter a valid date that is not in the future.').nullable().optional();
const guardianPhone = z.union([z.string().trim().max(32), z.null(), z.undefined()])
  .transform(value => {
    if (!value) return null;
    return normalizePhilippineMobile(value) ?? value.trim();
  })
  .refine(value => value === null || /^\+639\d{9}$/.test(value), 'Enter a Philippine mobile number such as +639XXXXXXXXX or 09XXXXXXXXX.');

export const studentInputSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  middleName: optionalText(80),
  lastName: z.string().trim().min(1).max(80),
  suffix: optionalText(20),
  dateOfBirth: dateValue,
  sex: z.enum(['female', 'male', 'unspecified']),
  gradeLevelId: z.uuid(),
  sectionName: z.string().trim().min(1).max(80),
  schoolYearId: z.uuid(),
  guardianName: z.string().trim().min(2).max(140),
  guardianRelationship: z.enum(['mother', 'father', 'parent', 'guardian', 'other']).default('guardian'),
  guardianContactNumber: guardianPhone,
  guardianSmsEnabled: z.boolean().default(false),
  address: optionalText(500),
  profilePictureUrl: z.union([z.url().max(2048), z.string().regex(/^\/uploads\/student-profiles\/[0-9a-f-]+\.(jpg|png|webp)$/i).max(160), z.literal('')]).nullish().transform(value => value || null),
});

export const studentStatusSchema = z.object({ status: z.enum(['active', 'inactive', 'graduated', 'transferred', 'archived']) });
export type StudentInput = z.infer<typeof studentInputSchema>;
