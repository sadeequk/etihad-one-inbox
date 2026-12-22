import { z } from 'zod';
import { query, queryOne } from '../db/db.js';
import { config } from '../config.js';
import { normalisePlotNo } from '../domain/records.js';

/**
 * Read-only lookup tools. The agent and the MCP server both use this list.
 * None of them can write: the only path to a saved record is a staff member pressing Approve.
 */
export interface LookupTool<S extends z.ZodRawShape = z.ZodRawShape> {
  name: string;
  description: string;
  input: S;
  run: (args: z.infer<z.ZodObject<S>>) => Promise<unknown>;
}

function defineTool<S extends z.ZodRawShape>(tool: LookupTool<S>): LookupTool<S> {
  return tool;
}

const digits = (s: string) => s.replace(/\D/g, '');

async function plotRow(plotNo: string) {
  return queryOne(
    `SELECT p.id, p.plot_no, p.block, p.size_marla, p.category, p.status, p.list_price,
            c.name AS owner_name, c.phone AS owner_phone,
            d.name AS dealer_name, d.agency AS dealer_agency
       FROM plots p
       LEFT JOIN customers c ON c.id = p.owner_id
       LEFT JOIN dealers d ON d.id = p.dealer_id
      WHERE p.plot_no = $1`,
    [normalisePlotNo(plotNo)],
  );
}

async function duesFor(plotId: number) {
  const rows = await query(
    `SELECT seq, due_date, amount, paid_amount, late_fee, status
       FROM installments WHERE plot_id = $1 ORDER BY seq`,
    [plotId],
  );
  const open = rows.filter((r) => r.status !== 'paid');
  const overdue = open.filter((r) => r.due_date < config.today);
  return {
    total_installments: rows.length,
    open_installments: open.length,
    overdue_installments: overdue.length,
    overdue_amount_pkr: overdue.reduce((s, r) => s + r.amount - r.paid_amount, 0),
    late_fees_pkr: rows.reduce((s, r) => s + r.late_fee, 0),
    next_due: open[0] ? { due_date: open[0].due_date, amount_pkr: open[0].amount - open[0].paid_amount } : null,
    installments: rows.map((r) => ({
      seq: r.seq,
      due_date: r.due_date,
      amount_pkr: r.amount,
      paid_pkr: r.paid_amount,
      late_fee_pkr: r.late_fee,
      status: r.status,
    })),
  };
}

export const lookupTools = [
  defineTool({
    name: 'lookup_plot',
    description:
      'Look up one plot by number (e.g. "A-118"). Returns size, status (available/booked/sold), list price, owner, dealer and a dues summary. If the plot does not exist it returns found:false with similar plot numbers.',
    input: { plot_no: z.string().describe('Plot number such as A-118') },
    async run({ plot_no }) {
      const plot = await plotRow(plot_no);
      if (!plot) {
        const n = normalisePlotNo(plot_no);
        const similar = await query(
          `SELECT plot_no FROM plots WHERE plot_no LIKE $1 OR plot_no LIKE $2 ORDER BY plot_no LIMIT 5`,
          [`%${n.slice(-3)}`, `${n.slice(0, 2)}%${n.slice(-2)}`],
        );
        return { found: false, plot_no: n, similar: similar.map((s) => s.plot_no) };
      }
      const dues = await duesFor(plot.id);
      const { id: _id, ...rest } = plot;
      return {
        found: true,
        ...rest,
        list_price_pkr: plot.list_price,
        dues: {
          overdue_installments: dues.overdue_installments,
          overdue_amount_pkr: dues.overdue_amount_pkr,
          late_fees_pkr: dues.late_fees_pkr,
        },
      };
    },
  }),

  defineTool({
    name: 'search_plots',
    description:
      'Search plots by block, size in marla, status and maximum price. Use it to check what is available for a buyer\'s requirement.',
    input: {
      block: z.string().optional().describe('Block letter, e.g. "D"'),
      size_marla: z.number().optional(),
      status: z.enum(['available', 'booked', 'sold']).optional(),
      max_price_pkr: z.number().optional(),
    },
    async run({ block, size_marla, status, max_price_pkr }) {
      const where: string[] = [];
      const params: unknown[] = [];
      if (block) { params.push(block.trim().toUpperCase()); where.push(`block = $${params.length}`); }
      if (size_marla) { params.push(size_marla); where.push(`size_marla = $${params.length}`); }
      if (status) { params.push(status); where.push(`status = $${params.length}`); }
      if (max_price_pkr) { params.push(max_price_pkr); where.push(`list_price <= $${params.length}`); }
      const rows = await query(
        `SELECT plot_no, block, size_marla, status, list_price AS list_price_pkr
           FROM plots ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
          ORDER BY plot_no LIMIT 15`,
        params,
      );
      return { count: rows.length, plots: rows };
    },
  }),

  defineTool({
    name: 'find_person',
    description:
      'Find customers/plot owners by name or phone number. Returns their phone, CNIC and the plots they own. Use it to confirm an owner or to find a sender by phone.',
    input: { query: z.string().describe('A name, part of a name, or a phone number') },
    async run({ query: q }) {
      const d = digits(q);
      const rows = await query(
        `SELECT c.id, c.name, c.phone, c.cnic,
                COALESCE(array_agg(p.plot_no) FILTER (WHERE p.plot_no IS NOT NULL), '{}') AS plots
           FROM customers c LEFT JOIN plots p ON p.owner_id = c.id
          WHERE c.name ILIKE $1 OR ($2 <> '' AND regexp_replace(c.phone, '\\D', '', 'g') LIKE $3)
          GROUP BY c.id ORDER BY c.name LIMIT 10`,
        [`%${q.trim()}%`, d.length >= 7 ? d : '', `%${d.slice(-7)}%`],
      );
      return { count: rows.length, people: rows.map(({ id: _id, ...r }) => r) };
    },
  }),

  defineTool({
    name: 'find_dealer',
    description:
      'Find a registered dealer by person name, agency name or phone. Use it whenever a message is signed by a dealer or estate agency.',
    input: { query: z.string().describe('Dealer name, agency name or phone') },
    async run({ query: q }) {
      const d = digits(q);
      const words = q.split(/[\s\-–,]+/).filter((w) => w.length >= 3);
      const params: unknown[] = [];
      const ors: string[] = [];
      for (const w of words.length ? words : [q]) {
        params.push(`%${w}%`);
        ors.push(`name ILIKE $${params.length} OR agency ILIKE $${params.length}`);
      }
      if (d.length >= 7) {
        params.push(`%${d.slice(-7)}%`);
        ors.push(`regexp_replace(phone, '\\D', '', 'g') LIKE $${params.length}`);
      }
      const rows = await query(
        `SELECT name, agency, phone, city FROM dealers WHERE ${ors.join(' OR ')} ORDER BY agency LIMIT 10`,
        params,
      );
      return { count: rows.length, dealers: rows };
    },
  }),

  defineTool({
    name: 'get_dues',
    description:
      'Get the installment schedule for a plot: which installments are paid, due or overdue, overdue amount and any late fees charged.',
    input: { plot_no: z.string() },
    async run({ plot_no }) {
      const plot = await plotRow(plot_no);
      if (!plot) return { found: false, plot_no: normalisePlotNo(plot_no) };
      return { found: true, plot_no: plot.plot_no, owner_name: plot.owner_name, today: config.today, ...(await duesFor(plot.id)) };
    },
  }),

  defineTool({
    name: 'get_payments',
    description:
      'List payments recorded against a plot, with deposit date and the date the payment was posted to the account. Use it to check claims like "I paid on 5 Dec".',
    input: {
      plot_no: z.string(),
      from_date: z.string().optional().describe('YYYY-MM-DD'),
      to_date: z.string().optional().describe('YYYY-MM-DD'),
    },
    async run({ plot_no, from_date, to_date }) {
      const plot = await plotRow(plot_no);
      if (!plot) return { found: false, plot_no: normalisePlotNo(plot_no) };
      const rows = await query(
        `SELECT amount AS amount_pkr, method, reference, deposited_on, posted_on, note
           FROM payments
          WHERE plot_id = $1
            AND ($2::date IS NULL OR deposited_on >= $2::date)
            AND ($3::date IS NULL OR deposited_on <= $3::date)
          ORDER BY deposited_on DESC LIMIT 20`,
        [plot.id, from_date ?? null, to_date ?? null],
      );
      return { found: true, plot_no: plot.plot_no, count: rows.length, payments: rows };
    },
  }),

  defineTool({
    name: 'find_existing_records',
    description:
      'Check for records already approved or waiting for review about the same plot or phone number, to avoid creating duplicates.',
    input: {
      plot_no: z.string().optional(),
      phone: z.string().optional(),
    },
    async run({ plot_no, phone }) {
      if (!plot_no && !phone) return { count: 0, items: [] };
      const params: unknown[] = [];
      const ors: string[] = [];
      if (plot_no) { params.push(normalisePlotNo(plot_no)); ors.push(`data->>'plot_no' = $${params.length}`); }
      if (phone && digits(phone).length >= 7) {
        params.push(`%${digits(phone).slice(-7)}%`);
        ors.push(`regexp_replace(COALESCE(data->>'phone', data->>'client_phone', ''), '\\D', '', 'g') LIKE $${params.length}`);
      }
      if (!ors.length) return { count: 0, items: [] };
      const rows = await query(
        `SELECT id, department, record_type, status, summary, created_at::date AS created_on
           FROM drafts WHERE status IN ('pending', 'approved') AND (${ors.join(' OR ')})
          ORDER BY created_at DESC LIMIT 10`,
        params,
      );
      return { count: rows.length, items: rows };
    },
  }),
];

export const lookupToolMap = new Map(lookupTools.map((t) => [t.name, t]));

export async function runLookupTool(name: string, args: unknown) {
  const tool = lookupToolMap.get(name);
  if (!tool) throw new Error(`Unknown tool ${name}`);
  const parsed = z.object(tool.input).safeParse(args ?? {});
  if (!parsed.success) {
    return { error: 'invalid arguments', issues: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) };
  }
  return (tool as LookupTool).run(parsed.data as any);
}
