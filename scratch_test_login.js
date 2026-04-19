import fs from 'fs';

async function testAuth() {
  console.log('[TEST] Attempting login with admin@campus.edu...');
  try {
    const res = await fetch('http://localhost:3000/api/v1/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@campus.edu', password: 'admin123' })
    });
    
    const data = await res.json();
    if (!res.ok) {
      console.error('[FAILED] Login error:', res.status, data);
      return;
    }
    
    console.log('[SUCCESS] Logged in:', data.user.email);
    console.log('[TEST] Checking profile endpoint...');
    
    const profileRes = await fetch('http://localhost:3000/api/v1/profile', {
      method: 'GET',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${data.token}`
      }
    });

    const profileData = await profileRes.json();
    if (!profileRes.ok) {
        console.error('[FAILED] Profile error:', profileRes.status, profileData);
        return;
    }
    
    console.log('[SUCCESS] Profile retrieved:', profileData.name);
    console.log('✅ Auth API is perfectly healthy!');
    
  } catch (error) {
    console.error('[CRASH] Test script failed:', error);
  }
}

testAuth();
