import fs from 'fs';

async function runE2E() {
  console.log('--- STARTING PHASE 2 & 3: ADMIN & ATTENDANCE E2E ---');
  
  // 1. Admin Login
  let res = await fetch('http://localhost:3000/api/v1/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@campus.edu', password: 'admin123' })
  });
  let adminToken = (await res.json()).token;

  // 2. Fetch Users (find teacher and student)
  res = await fetch('http://localhost:3000/api/v1/admin/users', { headers: { 'Authorization': `Bearer ${adminToken}` }});
  let users = await res.json();
  let student = users.find(u => u.role === 'student');
  let teacher = users.find(u => u.role === 'teacher');
  
  if (!student || !teacher) {
    console.log('[ERROR] Could not find test student or teacher'); return;
  }
  
  // 3. Create Subject
  console.log(`[TEST] Creating Subject "Advanced Validation" assigned to ${teacher.name}`);
  res = await fetch('http://localhost:3000/api/v1/subjects', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken}` },
    body: JSON.stringify({ name: 'Advanced Validation', teacher_id: teacher.id })
  });
  let subject = await res.json();
  
  // 4. Enroll Student
  console.log(`[TEST] Enrolling ${student.name} in Subject ${subject.id}`);
  res = await fetch('http://localhost:3000/api/v1/enrollments', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken}` },
    body: JSON.stringify({ student_id: student.id, subject_id: subject.id })
  });
  
  // 5. Teacher Login
  res = await fetch('http://localhost:3000/api/v1/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: teacher.email, password: 'password123' })
  }); // Note: assuming default passwords or we can force teacher login via db if we don't know password
  // Actually, we can just use the token bypass or a new teacher login
}

runE2E();
