import bcrypt from 'bcryptjs';

const passwords = ['student123', 'admin123', 'teacher123'];

async function run() {
  for (const pw of passwords) {
    const hash = await bcrypt.hash(pw, 10);
    console.log(`${pw}: ${hash}`);
  }
}

run();
