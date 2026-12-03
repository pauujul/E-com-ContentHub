const { Pool } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function runMigration() {
  console.log('🔄 Memulai migrasi kolom relasi template pada content_posts & schedules di Neon PostgreSQL...');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Tambahkan kolom opsional relasi template ke tabel content_posts (nullable, aman untuk data lama)
    await client.query(`
      ALTER TABLE content_posts
      ADD COLUMN IF NOT EXISTS template_id INTEGER NULL REFERENCES content_templates(id) ON DELETE SET NULL;
    `);
    await client.query(`
      ALTER TABLE content_posts
      ADD COLUMN IF NOT EXISTS template_title VARCHAR(255) NULL;
    `);
    await client.query(`
      ALTER TABLE content_posts
      ADD COLUMN IF NOT EXISTS canva_url TEXT NULL;
    `);

    // 2. Tambahkan kolom serupa ke tabel schedules agar tetap sinkron
    await client.query(`
      ALTER TABLE schedules
      ADD COLUMN IF NOT EXISTS template_id INTEGER NULL REFERENCES content_templates(id) ON DELETE SET NULL;
    `);
    await client.query(`
      ALTER TABLE schedules
      ADD COLUMN IF NOT EXISTS template_title VARCHAR(255) NULL;
    `);
    await client.query(`
      ALTER TABLE schedules
      ADD COLUMN IF NOT EXISTS canva_url TEXT NULL;
    `);

    await client.query('COMMIT');
    console.log('✅ Migrasi kolom template_id, template_title, dan canva_url BERHASIL!');

    const checkCols = await client.query(`
      SELECT table_name, column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_name IN ('content_posts', 'schedules')
        AND column_name IN ('template_id', 'template_title', 'canva_url')
      ORDER BY table_name, column_name;
    `);
    console.table(checkCols.rows);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Gagal menjalankan migrasi template jadwal:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

runMigration();
