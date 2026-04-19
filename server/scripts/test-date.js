import db from '../config/db.js';
const [rows] = await db.query(
  "SELECT date, COUNT(*) as cnt FROM attendance WHERE subject_id=1 AND DATE_FORMAT(date,'%Y-%m')='2026-04' GROUP BY date ORDER BY date"
);
rows.forEach(r => {
  console.log('type:', typeof r.date, '| instanceof Date:', r.date instanceof Date, '| value:', r.date);
  if (r.date instanceof Date) console.log('  -> normalized:', r.date.toISOString().slice(0,10));
  else console.log('  -> normalized:', String(r.date).slice(0,10));
});
process.exit(0);
