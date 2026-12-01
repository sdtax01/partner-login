import { z } from 'zod';
import { isValidIndianMobile } from './format';
import { OUTCOMES } from './constants';

export type FieldErrors<K extends string = string> = Partial<Record<K, string>>;

/** Runs a zod schema; returns {data} or {errors} keyed by the first path segment. */
export function validate<S extends z.ZodTypeAny>(schema: S, input: unknown): { data: z.infer<S>; errors?: undefined } | { data?: undefined; errors: FieldErrors } {
  const r = schema.safeParse(input);
  if (r.success) return { data: r.data };
  const errors: FieldErrors = {};
  for (const issue of r.error.issues) {
    const key = String(issue.path[0] ?? '_form');
    if (!errors[key]) errors[key] = issue.message;
  }
  return { errors };
}

const trimmed = (label: string, min = 1, max = 200) =>
  z.string().trim().min(min, `${label} is required`).max(max, `${label} is too long (max ${max} characters)`);

export const emailSchema = z.string().trim().min(1, 'Enter your email address').email('Enter a valid email address');

export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, 'Enter your password') });
export const forgotSchema = z.object({ email: emailSchema });

export const newPasswordSchema = z
  .object({
    password: z.string().min(8, 'Use at least 8 characters').max(72, 'Use at most 72 characters')
      .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), 'Include at least one letter and one number'),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'The passwords do not match' });

export const mobileSchema = z.string().trim().refine(isValidIndianMobile, 'Enter a valid 10-digit Indian mobile number (starting 6-9)');
const optionalMobile = z.string().trim().refine((v) => v === '' || isValidIndianMobile(v), 'Enter a valid 10-digit Indian mobile number');
const optionalEmail = z.string().trim().refine((v) => v === '' || z.string().email().safeParse(v).success, 'Enter a valid email address');
const optionalAmount = z.string().trim().refine((v) => v === '' || (/^\d+(\.\d{1,2})?$/.test(v) && Number(v) >= 0), 'Enter a valid amount (numbers only)');

export const leadSchema = z.object({
  business_name: z.string().trim().max(200).optional().default(''),
  contact_person: trimmed('Contact person', 2, 120),
  mobile: mobileSchema,
  whatsapp: optionalMobile,
  email: optionalEmail,
  city: z.string().trim().max(80).default(''),
  business_category: z.string().trim().max(80).default(''),
  service_id: z.string().default(''),
  est_value: optionalAmount,
  lead_source: z.string().trim().max(80).default(''),
  first_contact_date: z.string().default('').refine((v) => v === '' || /^\d{4}-\d{2}-\d{2}$/.test(v), 'Enter a valid date'),
  notes: z.string().trim().max(2000, 'Notes are too long (max 2000 characters)').default(''),
});
export type LeadFormValues = z.input<typeof leadSchema>;

export const clientEditSchema = leadSchema.omit({ mobile: true, first_contact_date: true });

export const noteSchema = z.object({ summary: trimmed('Note', 2, 1000), kind: z.enum(['note', 'call', 'meeting']) });

export const followUpSchema = z.object({
  client_id: z.string().min(1, 'Choose a client'),
  kind: z.enum(['call', 'meeting']),
  title: z.string().trim().max(120).default(''),
  due_local: z.string().min(1, 'Choose a date and time').refine((v) => !Number.isNaN(new Date(`${v}:00+05:30`).getTime()), 'Enter a valid date and time'),
  notes: z.string().trim().max(1000).default(''),
});

export const profileSchema = z.object({ full_name: trimmed('Full name', 2, 120), mobile: mobileSchema });

export const supportSchema = z.object({
  subject: z.string().trim().min(3, 'Subject must be at least 3 characters').max(200, 'Subject is too long (max 200)'),
  message: z.string().trim().min(3, 'Message must be at least 3 characters').max(4000, 'Message is too long (max 4000)'),
});

export const disputeSchema = z.object({ reason: z.string().trim().min(5, 'Please explain the dispute (at least 5 characters)').max(1000, 'Reason is too long (max 1000)') });

export const feedbackSchema = z.object({
  client_id: z.string().min(1, 'Choose a client'),
  rating: z.number({ error: 'Choose a rating from 1 to 5' }).int().min(1, 'Choose a rating from 1 to 5').max(5),
  category: z.enum(['', 'positive', 'suggestion', 'complaint']),
  comment: z.string().trim().max(2000, 'Comment is too long (max 2000)'),
});

const localDateTime = z.string().refine((v) => !Number.isNaN(new Date(`${v}:00+05:30`).getTime()), 'Enter a valid date and time');

export const completeFollowUpSchema = z.object({
  outcome: z.enum(OUTCOMES as [string, ...string[]], { error: 'Choose what happened' }),
  notes: z.string().trim().max(1000, 'Notes are too long (max 1000 characters)').default(''),
  next_local: z.string().default('').refine((v) => v === '' || !Number.isNaN(new Date(`${v}:00+05:30`).getTime()), 'Enter a valid date and time'),
});

export const rescheduleSchema = z.object({ due_local: z.string().min(1, 'Choose a date and time').pipe(localDateTime) });

export const waScheduleSchema = z.object({
  client_id: z.string().min(1, 'Choose a client'),
  template_id: z.string().default(''),
  body: z.string().trim().min(1, 'Enter the message').max(1000, 'Message is too long (max 1000 characters)'),
  when_local: z.string().min(1, 'Choose a date and time').pipe(localDateTime),
});

export const consentSchema = z.object({
  note: z.string().trim().min(5, 'Briefly note how the client agreed (at least 5 characters)').max(500, 'Note is too long (max 500 characters)'),
  confirm: z.literal(true, { error: 'Please confirm before recording consent' }),
});
export const withdrawSchema = z.object({ note: z.string().trim().max(500, 'Note is too long (max 500 characters)').default('') });
