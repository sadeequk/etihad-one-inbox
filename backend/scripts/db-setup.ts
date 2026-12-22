// Usage: npm run db:setup            (create tables, seed if empty)
//        npm run db:setup -- --reset (drop everything and reseed)
import { migrate, reset, seed, DEMO_USERS, DEMO_PASSWORD } from '../src/db/seed.js';
import { pool } from '../src/db/db.js';

if (process.argv.includes('--reset')) {
  await reset();
  console.log('Dropped all tables.');
}
await migrate();
const seeded = await seed();
console.log(seeded ? 'Seeded demo data.' : 'Database already has data; skipped seeding.');
console.log(`Demo logins (password "${DEMO_PASSWORD}"):`);
for (const u of DEMO_USERS) console.log(`  ${u.email.padEnd(28)} ${u.name}`);
await pool.end();
