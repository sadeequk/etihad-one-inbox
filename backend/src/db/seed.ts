import bcrypt from 'bcryptjs';
import { pool, query, transaction } from './db.js';
import { SCHEMA_SQL } from './schema.js';

export const DEMO_PASSWORD = 'demo1234';

export const DEMO_USERS = [
  { email: 'office@etihadtown.test', name: 'Front Office (all departments)', role: 'admin', department: null },
  { email: 'sales@etihadtown.test', name: 'Sara (Sales)', role: 'staff', department: 'sales' },
  { email: 'finance@etihadtown.test', name: 'Faisal (Finance)', role: 'staff', department: 'finance' },
  { email: 'recovery@etihadtown.test', name: 'Rashid (Recovery)', role: 'staff', department: 'recovery' },
  { email: 'support@etihadtown.test', name: 'Hina (Customer Service)', role: 'staff', department: 'customer_service' },
  { email: 'marketing@etihadtown.test', name: 'Maria (Marketing)', role: 'staff', department: 'marketing' },
  { email: 'transfer@etihadtown.test', name: 'Tahir (File Transfer)', role: 'staff', department: 'file_transfer' },
] as const;

const CUSTOMERS = [
  ['Zubair Ahmed', '0333-5566778', '35202-1234567-1'],
  ['Nasreen Bibi', '0345-2233445', '35201-7654321-2'],
  ['Farhan Qureshi', '0300-9876543', '35202-1111111-3'],
  ['Ayesha Siddiqui', '0321-1231234', '35202-2222222-4'],
  ['Bilal Hussain', '0312-4567890', '35201-3333333-5'],
  ['Rabia Khan', '0301-2345678', '35202-4444444-6'],
  ['Tariq Mehmood', '0334-8765432', '35201-5555555-7'],
  ['Saima Javed', '0322-3456789', '35202-6666666-8'],
  ['Kamran Yousaf', '0346-1928374', '35201-7777777-9'],
  ['Shahid Iqbal', '0300-5647382', '35202-8888888-1'],
  ['Zubair Ali', '0311-2223334', '35201-9999999-2'],
];

const DEALERS = [
  ['Imran Ali', 'Rehmat Estate', '0300-1112233', 'Lahore'],
  ['Imran Butt', 'Butt Estate & Builders', '0301-4445566', 'Lahore'],
  ['Kashif Mehmood', 'Al-Noor Properties', '0322-7778899', 'Lahore'],
  ['Sana Malik', 'Gulberg Associates', '0333-1212121', 'Lahore'],
  ['Faisal Shah', 'Pak Land Marketing', '0345-9090909', 'Kasur'],
];

// plot_no -> [owner name, dealer agency] for plots that are already sold.
const SOLD: Record<string, [string, string]> = {
  'A-121': ['Farhan Qureshi', 'Rehmat Estate'],
  'A-133': ['Nasreen Bibi', 'Al-Noor Properties'],
  'A-107': ['Rabia Khan', 'Gulberg Associates'],
  'B-117': ['Zubair Ahmed', 'Butt Estate & Builders'],
  'B-104': ['Tariq Mehmood', 'Rehmat Estate'],
  'B-122': ['Zubair Ali', 'Al-Noor Properties'],
  'C-205': ['Ayesha Siddiqui', 'Gulberg Associates'],
  'C-210': ['Saima Javed', 'Pak Land Marketing'],
  'D-305': ['Bilal Hussain', 'Rehmat Estate'],
  'D-312': ['Kamran Yousaf', 'Butt Estate & Builders'],
  'D-318': ['Shahid Iqbal', 'Al-Noor Properties'],
};
const BOOKED = new Set(['A-112', 'A-125', 'B-110', 'C-203', 'D-302', 'D-309']);

export async function migrate() {
  await pool.query(SCHEMA_SQL);
}

export async function reset() {
  await pool.query(
    'DROP TABLE IF EXISTS audit_log, records, drafts, messages, payments, installments, plots, dealers, customers, users CASCADE',
  );
}

function plotsSpec() {
  const plots: { plot_no: string; block: string; size: number; price: number }[] = [];
  for (let n = 101; n <= 140; n++) plots.push({ plot_no: `A-${n}`, block: 'A', size: 5, price: 4_200_000 + (n % 5) * 100_000 });
  for (let n = 101; n <= 130; n++) {
    const size = n % 3 === 0 ? 7 : 5;
    plots.push({ plot_no: `B-${n}`, block: 'B', size, price: size === 7 ? 5_900_000 : 4_000_000 + (n % 4) * 100_000 });
  }
  for (let n = 201; n <= 215; n++) plots.push({ plot_no: `C-${n}`, block: 'C', size: 10, price: 7_000_000 + (n % 5) * 200_000 });
  for (let n = 301; n <= 320; n++) plots.push({ plot_no: `D-${n}`, block: 'D', size: 10, price: 7_400_000 + (n % 6) * 150_000 });
  return plots;
}

function iso(d: Date) {
  return d.toISOString().slice(0, 10);
}

export async function seed() {
  const [{ count }] = await query<{ count: number }>('SELECT count(*)::int AS count FROM users');
  if (count > 0) return false;

  await transaction(async (db) => {
    const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
    for (const u of DEMO_USERS) {
      await db.query(
        'INSERT INTO users (email, name, password_hash, role, department) VALUES ($1,$2,$3,$4,$5)',
        [u.email, u.name, hash, u.role, u.department],
      );
    }

    const customerId = new Map<string, number>();
    for (const [name, phone, cnic] of CUSTOMERS) {
      const r = await db.query('INSERT INTO customers (name, phone, cnic) VALUES ($1,$2,$3) RETURNING id', [name, phone, cnic]);
      customerId.set(name, r.rows[0].id);
    }
    const dealerId = new Map<string, number>();
    for (const [name, agency, phone, city] of DEALERS) {
      const r = await db.query('INSERT INTO dealers (name, agency, phone, city) VALUES ($1,$2,$3,$4) RETURNING id', [name, agency, phone, city]);
      dealerId.set(agency, r.rows[0].id);
    }

    for (const p of plotsSpec()) {
      // A-118 is the plot the brief's booking example asks for: keep it available at 44 lac.
      const price = p.plot_no === 'A-118' ? 4_400_000 : p.price;
      const sold = SOLD[p.plot_no];
      const status = sold ? 'sold' : BOOKED.has(p.plot_no) ? 'booked' : 'available';
      const r = await db.query(
        `INSERT INTO plots (plot_no, block, size_marla, status, list_price, owner_id, dealer_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
        [p.plot_no, p.block, p.size, status, price, sold ? customerId.get(sold[0]) : null, sold ? dealerId.get(sold[1]) : null],
      );
      if (!sold) continue;

      // Monthly installments on the 10th, January to December 2026.
      const plotId = r.rows[0].id;
      const amount = p.plot_no === 'B-117' ? 45_000 : 50_000;
      for (let m = 0; m < 12; m++) {
        const due = new Date(Date.UTC(2026, m, 10));
        const dueIso = iso(due);
        // B-117 (Zubair Ahmed) has not paid October, November and December: 3 installments due.
        const unpaid = p.plot_no === 'B-117' && m >= 9;
        let lateFee = 0;
        let deposited = iso(new Date(Date.UTC(2026, m, 8)));
        let posted = deposited;
        let note: string | null = null;
        if (p.plot_no === 'A-133' && m === 11) {
          // The A-133 resident deposited on 5 Dec, but the bank credit was posted on 12 Dec,
          // after the 10 Dec due date, so the system charged a late fee.
          deposited = '2026-12-05';
          posted = '2026-12-12';
          lateFee = 2_500;
          note = 'Late fee auto-applied: credit posted after due date';
        }
        await db.query(
          `INSERT INTO installments (plot_id, seq, due_date, amount, paid_amount, late_fee, status)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [plotId, m + 1, dueIso, amount, unpaid ? 0 : amount, lateFee, unpaid ? 'due' : 'paid'],
        );
        if (!unpaid) {
          await db.query(
            `INSERT INTO payments (plot_id, amount, method, reference, deposited_on, posted_on, note)
             VALUES ($1,$2,$3,$4,$5,$6,$7)`,
            [plotId, amount, m % 2 ? 'bank_deposit' : 'online_transfer', `TXN${plotId}${String(m + 1).padStart(2, '0')}`, deposited, posted, note],
          );
        }
      }
    }
  });
  return true;
}
