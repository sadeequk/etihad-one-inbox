import { query, queryOne } from '../db/db.js';
import { config } from '../config.js';
import type { RecordType } from '../domain/records.js';

export interface Check {
  level: 'ok' | 'warn' | 'error';
  text: string;
}

const sameName = (a?: string | null, b?: string | null) => {
  if (!a || !b) return false;
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, '').trim();
  const [x, y] = [norm(a), norm(b)];
  return x === y || x.includes(y) || y.includes(x);
};

const digits = (s: unknown) => String(s ?? '').replace(/\D/g, '');

/**
 * Deterministic cross-checks against the database, run in code after the model answers.
 * They do not depend on the model telling the truth, so a message cannot talk its way past them.
 */
export async function runChecks(recordType: RecordType, data: Record<string, any>, messageId?: number): Promise<Check[]> {
  const checks: Check[] = [];
  const plotNo: string | undefined = data.plot_no;

  let plot: any = null;
  if (plotNo) {
    plot = await queryOne(
      `SELECT p.id, p.plot_no, p.status, p.size_marla, p.list_price, c.name AS owner_name
         FROM plots p LEFT JOIN customers c ON c.id = p.owner_id WHERE p.plot_no = $1`,
      [plotNo],
    );
    if (!plot) checks.push({ level: 'error', text: `Plot ${plotNo} does not exist in the system.` });
    else checks.push({ level: 'ok', text: `Plot ${plotNo} found (${plot.size_marla} marla, ${plot.status}).` });
  }

  switch (recordType) {
    case 'plot_booking': {
      if (plot && plot.status !== 'available') {
        checks.push({ level: 'error', text: `Plot ${plotNo} is already ${plot.status}; it cannot be booked again.` });
      }
      if (plot && data.price_pkr) {
        const diff = (data.price_pkr - plot.list_price) / plot.list_price;
        if (Math.abs(diff) > 0.1) {
          checks.push({ level: 'warn', text: `Agreed price ${fmt(data.price_pkr)} is ${Math.round(diff * 100)}% off the list price ${fmt(plot.list_price)}.` });
        } else {
          checks.push({ level: 'ok', text: `Price is in line with the list price ${fmt(plot.list_price)}.` });
        }
      }
      if (data.dealer_agency || data.dealer_name) {
        const dealer = await queryOne(
          `SELECT name, agency FROM dealers WHERE ($1::text IS NOT NULL AND agency ILIKE $1) OR ($2::text IS NOT NULL AND name ILIKE $2) LIMIT 1`,
          [data.dealer_agency ? `%${data.dealer_agency}%` : null, data.dealer_name ? `%${data.dealer_name}%` : null],
        );
        checks.push(
          dealer
            ? { level: 'ok', text: `Dealer is registered: ${dealer.name}, ${dealer.agency}.` }
            : { level: 'warn', text: 'Dealer is not in the registered dealer list.' },
        );
      }
      if (data.token_amount_pkr && data.price_pkr && data.token_amount_pkr > data.price_pkr) {
        checks.push({ level: 'error', text: 'Token amount is larger than the price.' });
      }
      break;
    }
    case 'payment_received': {
      if (data.reference_no) {
        const dup = await queryOne('SELECT 1 FROM payments WHERE reference = $1', [data.reference_no]);
        if (dup) checks.push({ level: 'error', text: `Reference ${data.reference_no} is already recorded as a payment.` });
      }
      if (data.payment_date && data.payment_date > config.today) {
        checks.push({ level: 'warn', text: `Payment date ${data.payment_date} is in the future.` });
      }
      if (plot && plot.status === 'available') {
        checks.push({ level: 'warn', text: `Plot ${plotNo} has no owner yet, so there is nothing to pay against.` });
      }
      break;
    }
    case 'billing_dispute': {
      if (plot) {
        const fees = await queryOne<{ fees: number }>(
          'SELECT COALESCE(sum(late_fee), 0)::int AS fees FROM installments WHERE plot_id = $1',
          [plot.id],
        );
        if (fees && fees.fees > 0) checks.push({ level: 'ok', text: `Late fees on file for ${plotNo}: ${fmt(fees.fees)}.` });
        if (data.claimed_payment_date) {
          const pay = await queryOne(
            'SELECT amount, deposited_on, posted_on FROM payments WHERE plot_id = $1 AND deposited_on = $2',
            [plot.id, data.claimed_payment_date],
          );
          checks.push(
            pay
              ? { level: 'ok', text: `A payment of ${fmt(pay.amount)} deposited on ${pay.deposited_on} is on file (posted ${pay.posted_on}).` }
              : { level: 'warn', text: `No payment found deposited on ${data.claimed_payment_date}.` },
          );
        }
      }
      break;
    }
    case 'payment_promise': {
      if (plot) {
        if (data.owner_name && !sameName(data.owner_name, plot.owner_name)) {
          checks.push({ level: 'warn', text: `Owner on file is ${plot.owner_name ?? 'nobody'}, not ${data.owner_name}.` });
        } else if (data.owner_name) {
          checks.push({ level: 'ok', text: `Owner matches: ${plot.owner_name}.` });
        }
        const due = await queryOne<{ n: number; amt: number }>(
          `SELECT count(*)::int AS n, COALESCE(sum(amount - paid_amount), 0)::int AS amt
             FROM installments WHERE plot_id = $1 AND status <> 'paid' AND due_date < $2`,
          [plot.id, config.today],
        );
        if (due) {
          if (data.installments_due !== undefined && data.installments_due !== due.n) {
            checks.push({ level: 'warn', text: `System shows ${due.n} overdue installments (${fmt(due.amt)}), message says ${data.installments_due}.` });
          } else {
            checks.push({ level: 'ok', text: `${due.n} overdue installments on file, total ${fmt(due.amt)}.` });
          }
        }
      }
      if (data.promised_date && data.promised_date < config.today) {
        checks.push({ level: 'warn', text: `Promised date ${data.promised_date} is in the past.` });
      }
      break;
    }
    case 'transfer_request': {
      if (plot && data.current_owner && !sameName(data.current_owner, plot.owner_name)) {
        checks.push({ level: 'error', text: `Owner on file is ${plot.owner_name ?? 'nobody'}, not ${data.current_owner}. Transfer needs the registered owner.` });
      } else if (plot && data.current_owner) {
        checks.push({ level: 'ok', text: `Current owner matches the file: ${plot.owner_name}.` });
      }
      if (plot) {
        const due = await queryOne<{ n: number }>(
          `SELECT count(*)::int AS n FROM installments WHERE plot_id = $1 AND status <> 'paid' AND due_date < $2`,
          [plot.id, config.today],
        );
        if (due && due.n > 0) checks.push({ level: 'warn', text: `${due.n} installments are overdue; dues must be cleared before transfer.` });
      }
      break;
    }
    case 'possession_request': {
      if (plot && plot.status !== 'sold') checks.push({ level: 'warn', text: `Plot ${plotNo} is ${plot.status}, not sold.` });
      break;
    }
    case 'lead': {
      if (data.phone) {
        const known = await queryOne('SELECT name FROM customers WHERE regexp_replace(phone, \'\\D\', \'\', \'g\') = $1', [digits(data.phone)]);
        if (known) checks.push({ level: 'ok', text: `Phone belongs to an existing customer: ${known.name}.` });
      }
      if (data.budget_min_pkr && data.budget_max_pkr && data.budget_min_pkr > data.budget_max_pkr) {
        checks.push({ level: 'error', text: 'Budget range is reversed.' });
      }
      if (data.preferred_block || data.plot_size_marla) {
        const avail = await queryOne<{ n: number }>(
          `SELECT count(*)::int AS n FROM plots WHERE status = 'available'
             AND ($1::text IS NULL OR block = $1) AND ($2::int IS NULL OR size_marla = $2)
             AND ($3::bigint IS NULL OR list_price <= $3)`,
          [data.preferred_block ?? null, data.plot_size_marla ?? null, data.budget_max_pkr ?? null],
        );
        if (avail) {
          checks.push(
            avail.n > 0
              ? { level: 'ok', text: `${avail.n} matching plots are available within budget.` }
              : { level: 'warn', text: 'No available plot matches this requirement and budget.' },
          );
        }
      }
      break;
    }
  }

  // Possible duplicates: the same plot/phone already pending or approved from another message.
  const phone = digits(data.phone ?? data.client_phone);
  if (plotNo || phone.length >= 7) {
    const dups = await query(
      `SELECT id, record_type, status FROM drafts
        WHERE status IN ('pending', 'approved') AND record_type = $1
          AND ($2::int IS NULL OR message_id <> $2)
          AND (($3::text IS NOT NULL AND data->>'plot_no' = $3)
               OR ($4::text IS NOT NULL AND regexp_replace(COALESCE(data->>'phone', data->>'client_phone', ''), '\\D', '', 'g') = $4))
        LIMIT 3`,
      [recordType, messageId ?? null, plotNo ?? null, phone.length >= 7 ? phone : null],
    );
    for (const d of dups) {
      checks.push({ level: 'warn', text: `Possible duplicate of draft #${d.id} (${d.status}).` });
    }
  }
  return checks;
}

function fmt(n: number) {
  return `Rs ${Number(n).toLocaleString('en-PK')}`;
}
