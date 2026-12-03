const { Pool } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function runMigration() {
  console.log('🔄 Memulai migrasi kolom notifikasi & pengingat jadwal di Neon PostgreSQL...');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(`
      ALTER TABLE users
      ADD COLUMN IF NOT EXISTS email_notifications_enabled BOOLEAN DEFAULT TRUE;
    `);

    await client.query(`
      ALTER TABLE content_posts
      ADD COLUMN IF NOT EXISTS notification_sent BOOLEAN NOT NULL DEFAULT FALSE;
    `);

    await client.query(`
      ALTER TABLE content_posts
      ADD COLUMN IF NOT EXISTS pre_reminder_sent BOOLEAN NOT NULL DEFAULT FALSE;
    `);

    await client.query(`
      ALTER TABLE schedules
      ADD COLUMN IF NOT EXISTS notification_sent BOOLEAN NOT NULL DEFAULT FALSE;
    `);

    await client.query(`
      ALTER TABLE schedules
      ADD COLUMN IF NOT EXISTS pre_reminder_sent BOOLEAN NOT NULL DEFAULT FALSE;
    `);

    // Pastikan jadwal lama yang sudah lewat lebih dari 2 jam lalu tidak dianggap baru saat scheduler diperluas jendelanya
    // (window query akan otomatis membatasi <= 2 jam terakhir, sehingga ini aman, namun kita pastikan nilai NULL di-set FALSE)
    await client.query(`
      UPDATE content_posts SET notification_sent = FALSE WHERE notification_sent IS NULL;
    `);
    await client.query(`
      UPDATE content_posts SET pre_reminder_sent = FALSE WHERE pre_reminder_sent IS NULL;
    `);
    await client.query(`
      UPDATE schedules SET notification_sent = FALSE WHERE notification_sent IS NULL;
    `);
    await client.query(`
      UPDATE schedules SET pre_reminder_sent = FALSE WHERE pre_reminder_sent IS NULL;
    `);

    await client.query('COMMIT');
    console.log('✅ Migrasi kolom notifikasi & pre_reminder_sent BERHASIL!');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Gagal menjalankan migrasi notifikasi:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

runMigration();
