import db from '../config/db.js';

async function migrate() {
  try {
    // Create subject_teachers table
    await db.query(`
      CREATE TABLE IF NOT EXISTS subject_teachers (
        id INT AUTO_INCREMENT PRIMARY KEY,
        subject_id INT NOT NULL,
        teacher_id INT NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY unique_subject_teacher (subject_id, teacher_id),
        FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
        FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);
    console.log('✅ subject_teachers table created');

    // Create indexes (ignore if already exist)
    await db.query('CREATE INDEX idx_subject_teachers_subject_id ON subject_teachers(subject_id)').catch(() => {});
    await db.query('CREATE INDEX idx_subject_teachers_teacher_id ON subject_teachers(teacher_id)').catch(() => {});
    console.log('✅ indexes created');

    // Migrate existing teacher_id from subjects table into subject_teachers
    const [existing] = await db.query('SELECT id, teacher_id FROM subjects WHERE teacher_id IS NOT NULL');
    for (const row of existing) {
      await db.query(
        'INSERT IGNORE INTO subject_teachers (subject_id, teacher_id) VALUES (?, ?)',
        [row.id, row.teacher_id]
      );
    }
    console.log(`✅ migrated ${existing.length} existing teacher assignments`);

    process.exit(0);
  } catch (err) {
    console.error('❌ Migration failed:', err.message);
    process.exit(1);
  }
}

migrate();
