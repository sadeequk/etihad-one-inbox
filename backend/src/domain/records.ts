import { z } from 'zod';

export const DEPARTMENTS = [
  'sales',
  'finance',
  'recovery',
  'customer_service',
  'marketing',
  'file_transfer',
] as const;
export type Department = (typeof DEPARTMENTS)[number];

export const DEPARTMENT_LABELS: Record<Department, string> = {
  sales: 'Sales',
  finance: 'Finance',
  recovery: 'Recovery',
  customer_service: 'Customer Service & Complaints',
  marketing: 'Marketing & Leads',
  file_transfer: 'File Transfer & Possession',
};

const plotNo = z
  .string()
  .regex(/^[A-Z]-\d{2,4}$/, 'plot number must look like A-118');
const phone = z
  .string()
  .regex(/^03\d{2}-?\d{7}$/, 'Pakistani mobile number, e.g. 0321-4455667');
const pkr = z.number().int().positive();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date as YYYY-MM-DD');

export interface FieldSpec {
  key: string;
  label: string;
  type: 'text' | 'number' | 'date' | 'enum' | 'longtext';
  options?: string[];
  required: boolean;
  hint?: string;
}

interface RecordTypeDef {
  department: Department;
  label: string;
  description: string;
  fields: FieldSpec[];
  schema: z.ZodObject<any>;
}

function f(
  key: string,
  label: string,
  type: FieldSpec['type'],
  required = false,
  extra: Partial<FieldSpec> = {},
): FieldSpec {
  return { key, label, type, required, ...extra };
}

const PAYMENT_METHODS = ['cash', 'bank_deposit', 'online_transfer', 'cheque', 'pay_order', 'other'];
const COMPLAINT_CATEGORIES = [
  'street_light', 'water', 'sewerage', 'roads', 'electricity', 'security',
  'cleanliness', 'billing', 'staff_behaviour', 'other',
];

export const RECORD_TYPES = {
  plot_booking: {
    department: 'sales',
    label: 'Plot booking',
    description: 'A dealer or client wants to book a specific plot for a named client.',
    fields: [
      f('plot_no', 'Plot', 'text', true, { hint: 'e.g. A-118' }),
      f('client_name', 'Client name', 'text', true),
      f('client_phone', 'Client phone', 'text', true),
      f('price_pkr', 'Agreed price (PKR)', 'number', true),
      f('token_amount_pkr', 'Token amount (PKR)', 'number'),
      f('token_method', 'Token paid by', 'enum', false, { options: PAYMENT_METHODS }),
      f('installment_years', 'Installment plan (years)', 'number'),
      f('dealer_name', 'Dealer', 'text'),
      f('dealer_agency', 'Dealer agency', 'text'),
      f('notes', 'Notes', 'longtext'),
    ],
    schema: z.object({
      plot_no: plotNo,
      client_name: z.string().min(2),
      client_phone: phone,
      price_pkr: pkr,
      token_amount_pkr: pkr.optional(),
      token_method: z.enum(PAYMENT_METHODS).optional(),
      installment_years: z.number().positive().max(10).optional(),
      dealer_name: z.string().optional(),
      dealer_agency: z.string().optional(),
      notes: z.string().optional(),
    }),
  },
  payment_received: {
    department: 'finance',
    label: 'Payment received',
    description: 'Money was paid or deposited (deposit slip, receipt, bank SMS, transfer).',
    fields: [
      f('plot_no', 'Plot', 'text', true),
      f('amount_pkr', 'Amount (PKR)', 'number', true),
      f('payment_date', 'Payment date', 'date', true),
      f('method', 'Method', 'enum', false, { options: PAYMENT_METHODS }),
      f('reference_no', 'Reference / transaction no.', 'text'),
      f('bank_name', 'Bank', 'text'),
      f('payer_name', 'Paid by', 'text'),
      f('notes', 'Notes', 'longtext'),
    ],
    schema: z.object({
      plot_no: plotNo,
      amount_pkr: pkr,
      payment_date: isoDate,
      method: z.enum(PAYMENT_METHODS).optional(),
      reference_no: z.string().optional(),
      bank_name: z.string().optional(),
      payer_name: z.string().optional(),
      notes: z.string().optional(),
    }),
  },
  billing_dispute: {
    department: 'finance',
    label: 'Billing dispute',
    description: 'Someone disputes a charge: late fee, wrong amount, payment not reflected.',
    fields: [
      f('plot_no', 'Plot', 'text', true),
      f('issue', 'Issue', 'longtext', true),
      f('disputed_charge', 'Disputed charge', 'text'),
      f('claimed_payment_date', 'Customer says paid on', 'date'),
      f('amount_pkr', 'Amount (PKR)', 'number'),
      f('notes', 'Notes', 'longtext'),
    ],
    schema: z.object({
      plot_no: plotNo,
      issue: z.string().min(5),
      disputed_charge: z.string().optional(),
      claimed_payment_date: isoDate.optional(),
      amount_pkr: pkr.optional(),
      notes: z.string().optional(),
    }),
  },
  payment_promise: {
    department: 'recovery',
    label: 'Promise to pay',
    description: 'An owner with overdue installments commits to pay by a date.',
    fields: [
      f('plot_no', 'Plot', 'text', true),
      f('owner_name', 'Owner', 'text'),
      f('installments_due', 'Installments due', 'number'),
      f('promised_amount_pkr', 'Promised amount (PKR)', 'number', true),
      f('promised_date', 'Promised by', 'date', true),
      f('remaining_plan', 'Plan for the rest', 'longtext'),
      f('notes', 'Notes', 'longtext'),
    ],
    schema: z.object({
      plot_no: plotNo,
      owner_name: z.string().optional(),
      installments_due: z.number().int().nonnegative().optional(),
      promised_amount_pkr: pkr,
      promised_date: isoDate,
      remaining_plan: z.string().optional(),
      notes: z.string().optional(),
    }),
  },
  complaint: {
    department: 'customer_service',
    label: 'Complaint',
    description: 'A resident reports a problem with services, maintenance or staff.',
    fields: [
      f('plot_no', 'Plot', 'text'),
      f('category', 'Category', 'enum', true, { options: COMPLAINT_CATEGORIES }),
      f('description', 'Description', 'longtext', true),
      f('since', 'Since', 'text', false, { hint: 'e.g. 1 week' }),
      f('reported_by', 'Reported by', 'text'),
      f('contact_phone', 'Contact phone', 'text'),
    ],
    schema: z.object({
      plot_no: plotNo.optional(),
      category: z.enum(COMPLAINT_CATEGORIES),
      description: z.string().min(5),
      since: z.string().optional(),
      reported_by: z.string().optional(),
      contact_phone: phone.optional(),
    }),
  },
  lead: {
    department: 'marketing',
    label: 'Sales lead',
    description: 'A prospective buyer asking about plots, prices or availability.',
    fields: [
      f('name', 'Name', 'text', true),
      f('phone', 'Phone', 'text', true),
      f('plot_size_marla', 'Plot size (marla)', 'number'),
      f('preferred_block', 'Preferred block', 'text'),
      f('budget_min_pkr', 'Budget from (PKR)', 'number'),
      f('budget_max_pkr', 'Budget up to (PKR)', 'number'),
      f('source', 'Source', 'text', false, { hint: 'ad, referral, walk-in, dealer' }),
      f('notes', 'Notes', 'longtext'),
    ],
    schema: z.object({
      name: z.string().min(2),
      phone: phone,
      plot_size_marla: z.number().positive().optional(),
      preferred_block: z.string().regex(/^[A-Z]$/).optional(),
      budget_min_pkr: pkr.optional(),
      budget_max_pkr: pkr.optional(),
      source: z.string().optional(),
      notes: z.string().optional(),
    }),
  },
  transfer_request: {
    department: 'file_transfer',
    label: 'File transfer',
    description: 'An owner wants to transfer a plot file to another person.',
    fields: [
      f('plot_no', 'Plot', 'text', true),
      f('current_owner', 'Current owner', 'text', true),
      f('transferee_name', 'Transfer to', 'text', true),
      f('transferee_cnic', 'Transferee CNIC', 'text'),
      f('transferee_phone', 'Transferee phone', 'text'),
      f('notes', 'Notes', 'longtext'),
    ],
    schema: z.object({
      plot_no: plotNo,
      current_owner: z.string().min(2),
      transferee_name: z.string().min(2),
      transferee_cnic: z.string().regex(/^\d{5}-?\d{7}-?\d$/).optional(),
      transferee_phone: phone.optional(),
      notes: z.string().optional(),
    }),
  },
  possession_request: {
    department: 'file_transfer',
    label: 'Possession request',
    description: 'An owner asks to take possession of their plot.',
    fields: [
      f('plot_no', 'Plot', 'text', true),
      f('owner_name', 'Owner', 'text'),
      f('requested_date', 'Requested date', 'date'),
      f('notes', 'Notes', 'longtext'),
    ],
    schema: z.object({
      plot_no: plotNo,
      owner_name: z.string().optional(),
      requested_date: isoDate.optional(),
      notes: z.string().optional(),
    }),
  },
} satisfies Record<string, RecordTypeDef>;

export type RecordType = keyof typeof RECORD_TYPES;
export const RECORD_TYPE_KEYS = Object.keys(RECORD_TYPES) as RecordType[];

/** Every field of every record type, for the flat "fields" object in the agent's output schema. */
export function allFieldKeys(): { key: string; type: FieldSpec['type'] }[] {
  const seen = new Map<string, FieldSpec['type']>();
  for (const def of Object.values(RECORD_TYPES)) {
    for (const field of def.fields) if (!seen.has(field.key)) seen.set(field.key, field.type);
  }
  return [...seen].map(([key, type]) => ({ key, type }));
}

/** Drop empty values and keep only the keys this record type knows. */
export function cleanFields(recordType: RecordType, data: Record<string, unknown>) {
  const def = RECORD_TYPES[recordType];
  const out: Record<string, unknown> = {};
  for (const field of def.fields) {
    let v = data[field.key];
    if (v === null || v === undefined || v === '') continue;
    if (field.type === 'number' && typeof v === 'string') {
      const n = Number(v.replace(/[,\s]/g, ''));
      if (!Number.isNaN(n)) v = n;
    }
    if (field.key === 'plot_no' && typeof v === 'string') v = normalisePlotNo(v);
    if (field.key === 'preferred_block' && typeof v === 'string') v = v.trim().toUpperCase();
    out[field.key] = v;
  }
  return out;
}

export function normalisePlotNo(v: string): string {
  const m = v.trim().toUpperCase().match(/^([A-Z])\s*-?\s*(\d{2,4})$/);
  return m ? `${m[1]}-${m[2]}` : v.trim().toUpperCase();
}

export function validateRecord(recordType: RecordType, data: Record<string, unknown>) {
  const def = RECORD_TYPES[recordType];
  const cleaned = cleanFields(recordType, data);
  const result = def.schema.safeParse(cleaned);
  if (result.success) return { ok: true as const, data: result.data, issues: [] as string[] };
  return {
    ok: false as const,
    data: cleaned,
    issues: result.error.issues.map((i) => `${i.path.join('.') || 'record'}: ${i.message}`),
  };
}
