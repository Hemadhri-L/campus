import { getSubjectAttendanceCalendar } from '../services/attendance.service.js';

const data = await getSubjectAttendanceCalendar(1, '2026-04');
console.log('Subject:', data.subject_name);
console.log('Total students:', data.total_students);
console.log('Days with attendance:');
data.days.forEach(d => {
  console.log(`  ${d.date} → present:${d.present_count} absent:${d.absent_count} marked:${d.marked_count}`);
});
process.exit(0);
