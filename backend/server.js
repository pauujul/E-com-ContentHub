const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const nodemailer = require('nodemailer');
const cron = require('node-cron');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const db = require('./db');

// ==========================================
// INISIALISASI MIDTRANS
// ==========================================
const midtransClient = require('midtrans-client');
const snap = new midtransClient.Snap({
  isProduction: process.env.MIDTRANS_IS_PRODUCTION === 'true',
  serverKey: process.env.MIDTRANS_SERVER_KEY || '',
  clientKey: process.env.MIDTRANS_CLIENT_KEY || '',
});
// ==========================================

const app = express();
const PORT = parseInt(process.env.PORT, 10) || 5000;

// Setup upload folder & static serving (dengan fallback /tmp untuk serverless)
let UPLOADS_DIR = path.join(__dirname, 'uploads');
try {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
} catch (e) {
  UPLOADS_DIR = path.join('/tmp', 'uploads');
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

// Multer Storage Configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const uniqueName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    cb(null, uniqueName);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
});

// Middlewares
app.use(cors());

// Normalisasi URL: Mendukung request dengan atau tanpa awalan /api secara otomatis
app.use((req, res, next) => {
  if (req.url !== '/' && !req.url.startsWith('/api') && !req.url.startsWith('/uploads')) {
    req.url = '/api' + req.url;
  }
  next();
});

app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));

// Helper: SHA-256 Hash
function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

// Helper: Resolusi URL Logo Resmi ContentHub (wajib HTTPS agar dapat dimuat oleh proxy gambar Gmail/Outlook)
function getEmailLogoUrl() {
  if (process.env.EMAIL_LOGO_URL) return process.env.EMAIL_LOGO_URL;
  const { frontendUrl } = getNotificationUrls();
  const baseUrl = frontendUrl.startsWith('https://') ? frontendUrl : 'https://e-com-content-hub.vercel.app';
  return `${baseUrl}/contenthub-logo.png`;
}

// Helper: Template Desain Email HTML Profesional ContentHub
function generateEmailHtml({ title, subtitle = '', name = '', bodyContent, otpCode = null, footerNote = '' }) {
  const logoUrl = getEmailLogoUrl();
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #0f172a;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f1f5f9; padding: 36px 12px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 580px; width: 100%; background-color: #ffffff; border-radius: 20px; overflow: hidden; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.06), 0 8px 10px -6px rgba(0,0,0,0.04); border: 1px solid #e2e8f0;">
          <!-- Header Branding dengan Logo Resmi ContentHub -->
          <tr>
            <td style="background: linear-gradient(135deg, #022467 0%, #005da7 60%, #0284c7 100%); padding: 28px 32px;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td width="58" valign="middle">
                    <div style="width: 46px; height: 46px; background-color: #ffffff; border-radius: 13px; padding: 4px; box-shadow: 0 4px 12px rgba(0,0,0,0.18);">
                      <img src="${logoUrl}" alt="ContentHub Logo" width="38" height="38" style="display: block; border-radius: 9px;" />
                    </div>
                  </td>
                  <td valign="middle">
                    <div style="font-size: 22px; font-weight: 800; color: #ffffff; letter-spacing: -0.4px; line-height: 1.2;">ContentHub</div>
                    <div style="color: rgba(255,255,255,0.88); font-size: 12px; margin-top: 3px;">Platform Manajemen Konten UMKM</div>
                  </td>
                  <td align="right" valign="middle">
                    <span style="background: rgba(255,255,255,0.18); color: #ffffff; padding: 6px 12px; border-radius: 999px; font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.6px; border: 1px solid rgba(255,255,255,0.22);">
                      Notifikasi Resmi
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Content Body -->
          <tr>
            <td style="padding: 36px 36px 28px 36px;">
              <h2 style="font-size: 20px; font-weight: 800; color: #0f172a; margin: 0 0 12px 0;">${title}</h2>
              ${subtitle ? `<p style="font-size: 14px; color: #64748b; margin: 0 0 20px 0;">${subtitle}</p>` : ''}
              <p style="font-size: 14px; color: #334155; line-height: 1.6; margin: 0 0 18px 0;">Halo <strong>${name || 'Pengguna ContentHub'}</strong>,</p>
              
              <div style="font-size: 14px; color: #334155; line-height: 1.6;">${bodyContent}</div>

              ${otpCode ? `
              <div style="background-color: #f8fafc; border: 2px dashed #0284c7; border-radius: 14px; padding: 24px; text-align: center; margin: 26px 0;">
                <div style="font-size: 11px; font-weight: 800; color: #0284c7; text-transform: uppercase; letter-spacing: 1.5px; margin-bottom: 8px;">KODE VERIFIKASI RESET KATA SANDI (OTP)</div>
                <div style="font-size: 36px; font-weight: 900; letter-spacing: 8px; color: #0f172a; font-family: monospace; padding: 4px 0;">${otpCode}</div>
                <div style="font-size: 12px; color: #64748b; margin-top: 10px;">Kode ini hanya berlaku selama <strong>15 menit</strong>. Jangan pernah memberikan kode ini kepada orang lain.</div>
              </div>
              ` : ''}

              <div style="margin-top: 28px; padding-top: 20px; border-top: 1px solid #f1f5f9; font-size: 12px; color: #64748b; line-height: 1.6;">
                ${footerNote || 'Jika Anda tidak pernah merasa melakukan permintaan ini, abaikan email ini atau segera ganti kata sandi akun Anda untuk menjaga keamanan.'}
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f8fafc; padding: 20px 36px; text-align: center; border-top: 1px solid #e2e8f0;">
              <p style="font-size: 11px; color: #94a3b8; margin: 0; line-height: 1.5;">
                © 2024-2026 ContentHub by Amigos Team. Dikirim otomatis oleh sistem notifikasi ContentHub.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// Helper: Escape karakter HTML agar teks judul/caption aman dirender di template email
function escapeHtml(text) {
  if (text === null || text === undefined) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Helper: Format tanggal/waktu jadwal konsisten ke zona waktu Indonesia (WIB & WITA)
function formatScheduleDateTime(dateInput) {
  const dateObj = new Date(dateInput);
  if (isNaN(dateObj.getTime())) return 'Waktu belum ditentukan';

  const datePartWib = dateObj.toLocaleDateString('id-ID', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'Asia/Jakarta',
  });
  const timeWib = dateObj.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  });
  const timeWita = dateObj.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Makassar',
  });
  return `${datePartWib} • ${timeWib} WIB (${timeWita} WITA)`;
}

// Helper: Resolusi URL Frontend & Backend Production vs Lokal
function getNotificationUrls() {
  const frontendUrl = (
    process.env.FRONTEND_URL ||
    (process.env.VERCEL ? 'https://e-com-content-hub.vercel.app' : 'http://localhost:5173')
  ).replace(/\/+$/, '');
  const backendUrl = (
    process.env.BASE_URL ||
    (process.env.VERCEL ? 'https://contenthub-api.vercel.app' : `http://localhost:${PORT}`)
  ).replace(/\/+$/, '');
  return { frontendUrl, backendUrl };
}

// Helper: Cek & Resolusi Konfigurasi SMTP (.env / Vercel Env -> Database web_settings)
async function resolveSmtpConfig() {
  const isMaskedOrEmpty = (val) => !val || !String(val).trim() || /^•+$/.test(String(val).trim());

  const envUser = process.env.SMTP_USER;
  const envPass = process.env.SMTP_PASS;
  const envHost = process.env.SMTP_HOST || 'smtp.gmail.com';
  const envPort = parseInt(process.env.SMTP_PORT, 10) || 465;
  const envSecure = process.env.SMTP_SECURE === 'true' || envPort === 465;
  const envFrom = process.env.SMTP_FROM || (envUser ? `ContentHub <${envUser}>` : null);

  if (envUser && !isMaskedOrEmpty(envPass)) {
    return {
      source: 'env',
      host: envHost,
      port: envPort,
      secure: envSecure,
      user: envUser,
      pass: envPass,
      from: envFrom || `ContentHub <${envUser}>`,
    };
  }

  let emailConfig = null;
  if ((db.hasPostgresConfig && db.hasPostgresConfig()) || (db.isPostgres && db.isPostgres())) {
    try {
      const emailRes = await db.query("SELECT value FROM web_settings WHERE key = 'email'");
      if (emailRes.rows.length > 0) emailConfig = emailRes.rows[0].value;
    } catch (e) {
      console.warn('⚠️  Gagal membaca SMTP web_settings dari DB:', e.message);
    }
  }

  if (!emailConfig) {
    const store = db.getStore ? db.getStore() : null;
    emailConfig = store?.web_settings?.email;
  }

  if (emailConfig && emailConfig.smtp_user && !isMaskedOrEmpty(emailConfig.smtp_pass)) {
    const dbHost = emailConfig.smtp_host || 'smtp.gmail.com';
    const dbPort = parseInt(emailConfig.smtp_port, 10) || 465;
    return {
      source: 'database',
      host: dbHost,
      port: dbPort,
      secure: emailConfig.smtp_secure !== undefined ? emailConfig.smtp_secure : dbPort === 465,
      user: emailConfig.smtp_user,
      pass: emailConfig.smtp_pass,
      from: emailConfig.smtp_from || `ContentHub <${emailConfig.smtp_user}>`,
    };
  }

  return null;
}

function createMailTransporter(smtpConfig, { pool = false } = {}) {
  const isGmail = String(smtpConfig.host || '').toLowerCase().includes('gmail.com');
  const transportBase = isGmail
    ? {
        service: 'gmail',
        auth: {
          user: smtpConfig.user,
          pass: smtpConfig.pass,
        },
      }
    : {
        host: smtpConfig.host,
        port: smtpConfig.port,
        secure: smtpConfig.secure,
        auth: {
          user: smtpConfig.user,
          pass: smtpConfig.pass,
        },
      };

  const poolOpts = pool
    ? {
        pool: true,
        maxConnections: 3,
        maxMessages: 50,
      }
    : {};

  return nodemailer.createTransport({
    ...transportBase,
    ...poolOpts,
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 7500,
  });
}

function buildEffectiveFrom(smtpConfig, templateType) {
  const isGmail = String(smtpConfig.host || '').toLowerCase().includes('gmail.com');
  const isSecurityEmail = ['forgot_password', 'reset_password', 'reset_password_success', 'change_password'].includes(templateType);
  let effectiveFrom = smtpConfig.from;
  if (isGmail) {
    if (!effectiveFrom || effectiveFrom.includes('contenthub.id')) {
      effectiveFrom = `ContentHub <${smtpConfig.user}>`;
    } else if (!isSecurityEmail && effectiveFrom.includes('ContentHub Security')) {
      effectiveFrom = effectiveFrom.replace('ContentHub Security', 'ContentHub');
    }
  }
  return effectiveFrom || `ContentHub <${smtpConfig.user}>`;
}

// Helper: Email Notification Service (using SMTP settings or console logger simulation)
async function sendEmailNotification(to, subject, bodyText, templateType = 'general', htmlContent = null, options = {}) {
  const cleanRecipient = String(to || '').trim();
  console.log(`\n📧 [EMAIL DISPATCH - ${templateType.toUpperCase()}]`);
  console.log(`   To: ${cleanRecipient || '(kosong)'}`);
  console.log(`   Subject: ${subject}`);

  if (!cleanRecipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanRecipient) || cleanRecipient.endsWith('@contenthub.id')) {
    console.warn(`   ⏭️  Lewati pengiriman email karena alamat tujuan tidak valid atau placeholder: ${cleanRecipient}`);
    return { success: false, delivered: false, skipped: true, reason: 'invalid_or_placeholder_email' };
  }

  let transporter = options.transporter || null;
  const shouldCloseTransporter = !options.transporter;

  try {
    const smtpConfig = options.smtpConfig || (await resolveSmtpConfig());

    if (smtpConfig) {
      if (!transporter) {
        transporter = createMailTransporter(smtpConfig, { pool: false });
      }

      const mailOptions = {
        from: buildEffectiveFrom(smtpConfig, templateType),
        replyTo: smtpConfig.user,
        to: cleanRecipient,
        subject,
        text: bodyText,
      };

      if (htmlContent) {
        mailOptions.html = htmlContent;
      }

      const SEND_TIMEOUT_MS = 7500;
      let timeoutHandle = null;
      const sendPromise = transporter.sendMail(mailOptions);
      const timeoutPromise = new Promise((_, reject) => {
        timeoutHandle = setTimeout(() => reject(new Error(`SMTP timeout (${SEND_TIMEOUT_MS}ms)`)), SEND_TIMEOUT_MS);
      });

      const info = await Promise.race([sendPromise, timeoutPromise]).finally(() => {
        if (timeoutHandle) clearTimeout(timeoutHandle);
      });

      const accepted = Array.isArray(info?.accepted) ? info.accepted : [];
      const rejected = Array.isArray(info?.rejected) ? info.rejected : [];
      if (rejected.length > 0 && accepted.length === 0) {
        console.error('   ❌ Penerima ditolak server SMTP:', rejected, '| Response:', info?.response);
        return { success: false, delivered: false, rejected, response: info?.response };
      }

      console.log('   ✅ Email BERHASIL TERKIRIM via SMTP ke:', cleanRecipient, '| Accepted:', accepted.join(','), '| Message ID:', info.messageId);
      return {
        success: true,
        messageId: info.messageId,
        accepted,
        rejected,
        delivered: true,
        source: smtpConfig.source,
      };
    } else {
      console.log('   ℹ️  [SMTP SIMULATED] Kredensial SMTP belum dikonfigurasi pada Environment Variables Vercel / Pengaturan Email Admin.');
      console.log(`   Simulasi Body:\n${bodyText}\n`);
      return { success: true, simulated: true, delivered: false };
    }
  } catch (err) {
    console.error('   ❌ GAGAL Mengirim Email via SMTP:', err.message);
    throw err;
  } finally {
    if (shouldCloseTransporter && transporter && typeof transporter.close === 'function') {
      try {
        transporter.close();
      } catch (_) {}
    }
  }
}

// ==========================================
// ROOT & HEALTH CHECK
// ==========================================
app.get('/', (req, res) => {
  res.json({
    status: 'success',
    message: 'ContentHub Backend API berjalan aktif!',
    version: '2.0.0',
    tim: 'Amigos Team',
    database_mode: db.isPostgres ? (db.isPostgres() ? 'PostgreSQL Neon Cloud' : 'Resilient Local Store') : 'Active',
    endpoints: [
      '/api/health',
      '/api/auth/login',
      '/api/auth/register',
      '/api/auth/me',
      '/api/auth/users',
      '/api/auth/profile',
      '/api/auth/change-email',
      '/api/auth/change-password',
      '/api/products',
      '/api/orders',
      '/api/posts',
      '/api/content/terms',
      '/api/content/privacy',
      '/api/content/partnerships',
      '/api/content/articles',
      '/api/content/about',
      '/api/hero-slides',
      '/api/admin/hero-slides',
      '/api/settings',
      '/api/cron/reminders',
      '/api/admin/stats',
      '/api/upload',
    ],
  });
});

app.get('/api/health', async (req, res) => {
  try {
    const dbTest = await db.query('SELECT NOW() AS current_time');
    const smtpConfig = await resolveSmtpConfig().catch(() => null);
    res.json({
      status: 'healthy',
      database: db.isPostgres ? (db.isPostgres() ? 'Neon PostgreSQL Connected' : 'Local Fallback Storage') : 'connected',
      smtp_configured: Boolean(smtpConfig),
      smtp_source: smtpConfig ? smtpConfig.source : 'none',
      db_time: dbTest.rows[0]?.current_time || new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({ status: 'unhealthy', error: error.message });
  }
});

// ==========================================
// 1. FILE UPLOAD ENDPOINT
// ==========================================
app.post('/api/upload', upload.single('image'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Tidak ada file gambar yang diunggah.' });
    }
    const protocol = req.protocol;
    const host = req.get('host');
    const fileUrl = `${protocol}://${host}/uploads/${req.file.filename}`;

    res.json({
      success: true,
      message: 'Gambar berhasil diunggah.',
      data: {
        filename: req.file.filename,
        url: fileUrl,
        size: req.file.size,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal mengunggah file', error: error.message });
  }
});

// ==========================================
// 2. AUTENTIKASI, PROFIL & KEAMANAN AKUN
// ==========================================

// POST /api/auth/login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email dan password wajib diisi.' });
    }

    const query = `
      SELECT id, name, email, password, role, phone, business_name, industry, avatar_url, email_verified, COALESCE(email_notifications_enabled, TRUE) AS email_notifications_enabled 
      FROM users 
      WHERE LOWER(email) = LOWER($1)
    `;
    const result = await db.query(query, [email.trim()]);

    if (result.rows.length === 0) {
      return res.status(401).json({ success: false, message: 'Akun dengan email tersebut tidak ditemukan.' });
    }

    const user = result.rows[0];
    const inputHash = hashPassword(password);
    // Mendukung hash sha256, plain, serta alias default demo ('admin123' / '123' / 'password123')
    const isPasswordValid = 
      user.password === inputHash || 
      user.password === password ||
      (user.password === 'a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3' && 
        (password === 'admin123' || password === '123' || password === 'password123'));

    if (!isPasswordValid) {
      return res.status(401).json({ success: false, message: 'Password yang Anda masukkan salah.' });
    }

    await db.query('UPDATE users SET updated_at = NOW() WHERE id = $1', [user.id]);

    const tokenPayload = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      issuedAt: Date.now(),
    };
    const token = Buffer.from(JSON.stringify(tokenPayload)).toString('base64');

    res.json({
      success: true,
      message: `Login berhasil! Selamat datang, ${user.name}.`,
      data: {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          phone: user.phone,
          business_name: user.business_name,
          industry: user.industry,
          avatar_url: user.avatar_url,
          email_verified: user.email_verified,
          email_notifications_enabled: user.email_notifications_enabled !== false,
        },
        token,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, message: 'Gagal memproses login.', error: error.message });
  }
});

// POST /api/auth/register
app.post('/api/auth/register', async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      phone = '',
      role = 'customer',
      business_name = 'UMKM Mitra ContentHub',
      industry = 'Kuliner & F&B',
      avatar_url = null,
      email_notifications_enabled = true,
    } = req.body;

    const cleanName = String(name ?? '').trim();
    const cleanEmail = String(email ?? '').trim().toLowerCase();
    const rawPassword = String(password ?? '');

    if (!cleanName || !cleanEmail || !rawPassword) {
      return res.status(400).json({ success: false, message: 'Nama lengkap, email, dan kata sandi wajib diisi.' });
    }

    const cleanRole = ['customer', 'admin', 'editor'].includes(role) ? role : 'customer';
    const cleanPhone = String(phone ?? '').trim();
    const cleanBusinessName = String(business_name ?? '').trim() || 'UMKM Mitra ContentHub';
    const cleanIndustry = String(industry ?? '').trim() || 'Kuliner & F&B';

    const existing = await db.query('SELECT id FROM users WHERE LOWER(email) = LOWER($1)', [cleanEmail]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ success: false, message: 'Alamat email ini sudah terdaftar. Silakan gunakan email lain atau login.' });
    }

    const hashedPassword = hashPassword(rawPassword);
    const defaultAvatar = avatar_url || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&h=200&fit=crop';
    const notificationsAllowed = email_notifications_enabled !== false;

    const insertResult = await db.query(
      `INSERT INTO users (name, email, password, role, phone, business_name, industry, avatar_url, email_verified, email_notifications_enabled, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE, $9, NOW(), NOW())
       RETURNING id, name, email, role, phone, business_name, industry, avatar_url, email_notifications_enabled, created_at`,
      [cleanName, cleanEmail, hashedPassword, cleanRole, cleanPhone, cleanBusinessName, cleanIndustry, defaultAvatar, notificationsAllowed]
    );

    const newUser = insertResult.rows[0];

    // Trigger Welcome Email Notification via SMTP service (wajib await agar tidak terpotong di Vercel Serverless)
    let welcomeEmailSent = false;
    if (notificationsAllowed) {
      try {
        const welcomeSubject = `Selamat Datang di ContentHub, ${newUser.name}!`;
        const welcomeBody = `Halo ${newUser.name},\n\nSelamat datang di ContentHub! Akun Anda untuk bisnis "${newUser.business_name}" telah aktif.\nNikmati kalender konten interaktif, puluhan template Canva siap pakai, dan otomatisasi penjadwalan konten sekarang juga.\n\nSalam,\nTim ContentHub (Amigos Team)`;
        const welcomeHtml = generateEmailHtml({
          title: 'Selamat Datang di ContentHub!',
          subtitle: 'Akun workspace editorial UMKM Anda telah aktif.',
          name: newUser.name,
          bodyContent: `Akun Anda untuk usaha <strong>${escapeHtml(newUser.business_name)}</strong> (${escapeHtml(newUser.email)}) telah resmi terdaftar.<br><br>Sekarang Anda dapat menyusun kalender konten, memilih template Canva siap pakai, dan menerima konfirmasi serta pengingat jadwal langsung ke email Anda.`,
          footerNote: 'Terima kasih telah bergabung bersama ContentHub by Amigos Team.',
        });
        const mailRes = await sendEmailNotification(newUser.email, welcomeSubject, welcomeBody, 'welcome', welcomeHtml);
        welcomeEmailSent = Boolean(mailRes?.delivered);
      } catch (mailErr) {
        console.warn('⚠️  Peringatan pengiriman welcome email:', mailErr.message);
      }
    }

    const tokenPayload = { id: newUser.id, name: newUser.name, email: newUser.email, role: newUser.role, issuedAt: Date.now() };
    const token = Buffer.from(JSON.stringify(tokenPayload)).toString('base64');

    res.status(201).json({
      success: true,
      message: `Pendaftaran berhasil! Selamat datang di ContentHub, ${newUser.name}.`,
      email_delivered: welcomeEmailSent,
      data: { user: newUser, token },
    });
  } catch (error) {
    console.error('Registration error:', error);
    if (error && error.code === '23505') {
      return res.status(409).json({ success: false, message: 'Alamat email ini sudah terdaftar. Silakan gunakan email lain atau login.' });
    }
    res.status(500).json({ success: false, message: 'Gagal memproses pendaftaran pengguna.', error: error.message });
  }
});

// GET /api/auth/me
app.get('/api/auth/me', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    let targetId = req.query.id;

    if (!targetId && authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const decoded = JSON.parse(Buffer.from(authHeader.split(' ')[1], 'base64').toString('ascii'));
        targetId = decoded.id;
      } catch (e) {}
    }

    if (!targetId) {
      return res.status(400).json({ success: false, message: 'Parameter id atau token authorization diperlukan.' });
    }

    const result = await db.query('SELECT id, name, email, role, phone, business_name, industry, avatar_url, email_verified, COALESCE(email_notifications_enabled, TRUE) AS email_notifications_enabled, created_at FROM users WHERE id = $1', [targetId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal memeriksa sesi pengguna', error: error.message });
  }
});

// PUT /api/auth/profile (Update Profile Pengguna: Nama, Telepon, Nama Usaha, Industri, Foto Profil, Izin Notifikasi)
app.put('/api/auth/profile', async (req, res) => {
  try {
    const { id, name, phone, business_name, industry, avatar_url, email_notifications_enabled } = req.body;

    if (!id) {
      return res.status(400).json({ success: false, message: 'ID pengguna diperlukan.' });
    }

    const store = db.getStore ? db.getStore() : null;
    if (store) {
      const uIndex = store.users.findIndex((u) => u.id === parseInt(id, 10));
      if (uIndex !== -1) {
        if (name) store.users[uIndex].name = name.trim();
        if (phone !== undefined) store.users[uIndex].phone = phone.trim();
        if (business_name) store.users[uIndex].business_name = business_name.trim();
        if (industry) store.users[uIndex].industry = industry.trim();
        if (avatar_url) store.users[uIndex].avatar_url = avatar_url;
        if (email_notifications_enabled !== undefined) store.users[uIndex].email_notifications_enabled = email_notifications_enabled !== false;
        store.users[uIndex].updated_at = new Date().toISOString();
        db.saveStore();

        return res.json({
          success: true,
          message: 'Profil berhasil diperbarui.',
          data: store.users[uIndex],
        });
      }
    }

    const updateQuery = `
      UPDATE users 
      SET name = COALESCE($1, name),
          phone = COALESCE($2, phone),
          business_name = COALESCE($3, business_name),
          industry = COALESCE($4, industry),
          avatar_url = COALESCE($5, avatar_url),
          email_notifications_enabled = COALESCE($6, email_notifications_enabled),
          updated_at = NOW()
      WHERE id = $7
      RETURNING id, name, email, role, phone, business_name, industry, avatar_url, email_notifications_enabled, updated_at;
    `;
    const result = await db.query(updateQuery, [
      name || null,
      phone !== undefined ? phone : null,
      business_name || null,
      industry || null,
      avatar_url || null,
      email_notifications_enabled !== undefined ? (email_notifications_enabled !== false) : null,
      id
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    }

    res.json({ success: true, message: 'Profil berhasil diperbarui.', data: result.rows[0] });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ success: false, message: 'Gagal memperbarui profil.', error: error.message });
  }
});

// PUT /api/auth/change-email (Ganti Email Aman disertai konfirmasi email)
app.put('/api/auth/change-email', async (req, res) => {
  try {
    const { id, current_password, new_email } = req.body;

    if (!id || !current_password || !new_email) {
      return res.status(400).json({ success: false, message: 'ID pengguna, password saat ini, dan email baru wajib diisi.' });
    }

    const cleanNewEmail = new_email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanNewEmail)) {
      return res.status(400).json({ success: false, message: 'Format alamat email baru tidak valid.' });
    }

    const userRes = await db.query('SELECT * FROM users WHERE id = $1', [id]);
    if (userRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    }
    const user = userRes.rows[0];

    const inputHash = hashPassword(current_password);
    if (user.password !== inputHash && user.password !== current_password) {
      return res.status(401).json({ success: false, message: 'Password saat ini yang Anda masukkan salah.' });
    }

    const checkExisting = await db.query('SELECT id FROM users WHERE LOWER(email) = LOWER($1) AND id != $2', [cleanNewEmail, id]);
    if (checkExisting.rows.length > 0) {
      return res.status(409).json({ success: false, message: 'Alamat email baru tersebut sudah digunakan oleh akun lain.' });
    }

    const oldEmail = user.email;

    // Update in store or database
    const store = db.getStore ? db.getStore() : null;
    if (store) {
      const uIndex = store.users.findIndex((u) => u.id === parseInt(id, 10));
      if (uIndex !== -1) {
        store.users[uIndex].email = cleanNewEmail;
        store.users[uIndex].updated_at = new Date().toISOString();
        db.saveStore();
      }
    } else {
      await db.query('UPDATE users SET email = $1, updated_at = NOW() WHERE id = $2', [cleanNewEmail, id]);
    }

    // Send confirmation email
    try {
      const emailBody = `Halo ${user.name},\n\nAlamat email akun ContentHub Anda berhasil diubah dari ${oldEmail} menjadi ${cleanNewEmail}.\nJika Anda tidak melakukan perubahan ini, segera hubungi customer support kami.\n\nSalam,\nTim Keamanan ContentHub`;
      const emailHtml = generateEmailHtml({
        title: 'Konfirmasi Perubahan Email Akun',
        subtitle: 'Pembaruan alamat email resmi ContentHub Anda',
        name: user.name,
        bodyContent: `
          <p>Alamat email akun ContentHub Anda berhasil diperbarui dari <strong>${escapeHtml(oldEmail)}</strong> menjadi <strong>${escapeHtml(cleanNewEmail)}</strong>.</p>
          <p style="color:#475569;font-size:13px;">Seluruh notifikasi jadwal, transaksi, dan keamanan akun selanjutnya akan dikirimkan ke alamat email baru tersebut.</p>
        `,
      });
      await sendEmailNotification(cleanNewEmail, 'Konfirmasi Perubahan Email Akun ContentHub', emailBody, 'reset_password', emailHtml);
    } catch (mailErr) {
      console.warn('⚠️  Peringatan pengiriman email konfirmasi ganti email:', mailErr.message);
    }

    res.json({
      success: true,
      message: `Email berhasil diubah ke ${cleanNewEmail}. Notifikasi konfirmasi telah dikirimkan.`,
      data: { id: user.id, email: cleanNewEmail },
    });
  } catch (error) {
    console.error('Change email error:', error);
    res.status(500).json({ success: false, message: 'Gagal memperbarui alamat email.', error: error.message });
  }
});

// PUT /api/auth/change-password (Ganti Kata Sandi dengan Enkripsi & Notifikasi Email via Gmail SMTP)
app.put('/api/auth/change-password', async (req, res) => {
  try {
    const { id, current_password, new_password, confirm_password } = req.body;

    if (!id || !current_password || !new_password) {
      return res.status(400).json({ success: false, message: 'ID pengguna, password lama, dan password baru wajib diisi.' });
    }

    if (new_password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password baru minimal harus terdiri dari 6 karakter.' });
    }

    if (confirm_password && new_password !== confirm_password) {
      return res.status(400).json({ success: false, message: 'Konfirmasi password baru tidak cocok.' });
    }

    const userRes = await db.query('SELECT * FROM users WHERE id = $1', [id]);
    if (userRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    }
    const user = userRes.rows[0];

    const inputHash = hashPassword(current_password);
    if (user.password !== inputHash && user.password !== current_password) {
      return res.status(401).json({ success: false, message: 'Password lama yang Anda masukkan salah.' });
    }

    const newHashed = hashPassword(new_password);

    const store = db.getStore ? db.getStore() : null;
    if (store) {
      const uIndex = store.users.findIndex((u) => u.id === parseInt(id, 10));
      if (uIndex !== -1) {
        store.users[uIndex].password = newHashed;
        store.users[uIndex].updated_at = new Date().toISOString();
        db.saveStore();
      }
    } else {
      await db.query('UPDATE users SET password = $1, updated_at = NOW() WHERE id = $2', [newHashed, id]);
    }

    // Kirim notifikasi konfirmasi pergantian password ke email pengguna via Gmail SMTP
    const updateTime = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });
    const subject = '[ContentHub] Keamanan Akun: Kata Sandi Berhasil Diperbarui';
    const bodyContent = `Kata sandi akun ContentHub Anda (<strong>${user.email}</strong>) telah berhasil diperbarui pada <strong>${updateTime} WIB</strong> melalui menu Pengaturan Profil.<br><br>Jika ini adalah Anda, tidak ada tindakan lebih lanjut yang diperlukan.`;
    const plainText = `Halo ${user.name},\n\nKata sandi akun ContentHub Anda (${user.email}) telah berhasil diperbarui pada ${updateTime} WIB.\nJika Anda tidak merasa melakukan perubahan ini, segera hubungi tim customer service ContentHub.\n\nSalam hangat,\nTim Keamanan ContentHub`;

    const htmlContent = generateEmailHtml({
      title: 'Pemberitahuan Keamanan Akun',
      subtitle: 'Konfirmasi perubahan kata sandi berhasil diproses.',
      name: user.name,
      bodyContent,
      footerNote: 'Jika Anda TIDAK merasa melakukan perubahan ini, akun Anda kemungkinan telah diakses tanpa izin. Segera hubungi customer support atau lakukan reset kata sandi.',
    });

    try {
      await sendEmailNotification(user.email, subject, plainText, 'change_password', htmlContent);
    } catch (mailErr) {
      console.warn('⚠️  Peringatan pengiriman email ganti password:', mailErr.message);
    }

    res.json({
      success: true,
      message: 'Kata sandi berhasil diperbarui dengan aman. Notifikasi konfirmasi telah dikirim ke alamat email Gmail Anda.',
    });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ success: false, message: 'Gagal memperbarui kata sandi.', error: error.message });
  }
});

// POST /api/auth/forgot-password (Kirim Kode OTP Verifikasi ke Gmail Terdaftar via Gmail SMTP)
app.post('/api/auth/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || !email.trim()) {
      return res.status(400).json({ success: false, message: 'Alamat email wajib diisi.' });
    }

    const cleanEmail = email.trim().toLowerCase();

    // 1. Cek apakah pengguna terdaftar di database
    let user = null;
    if (db.isPostgres && db.isPostgres()) {
      const userRes = await db.query('SELECT id, name, email FROM users WHERE LOWER(email) = LOWER($1)', [cleanEmail]);
      if (userRes.rows.length > 0) user = userRes.rows[0];
    } else {
      const store = db.getStore ? db.getStore() : null;
      user = store?.users?.find((u) => u.email.toLowerCase() === cleanEmail);
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Alamat email tidak terdaftar di sistem ContentHub. Harap periksa ejaan atau daftar akun baru.',
      });
    }

    // 2. Generate 6-digit OTP code & Token
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const token = crypto.randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // Berlaku 15 menit

    // 3. Simpan ke database password_resets
    if (db.isPostgres && db.isPostgres()) {
      await db.query(`
        CREATE TABLE IF NOT EXISTS password_resets (
          id SERIAL PRIMARY KEY,
          email VARCHAR(255) NOT NULL,
          otp VARCHAR(10) NOT NULL,
          token VARCHAR(255),
          expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
          used BOOLEAN DEFAULT FALSE,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);

      // Nonaktifkan token lama yang belum digunakan untuk email ini
      await db.query('UPDATE password_resets SET used = TRUE WHERE LOWER(email) = LOWER($1) AND used = FALSE', [cleanEmail]);

      // Masukkan token baru
      await db.query(
        'INSERT INTO password_resets (email, otp, token, expires_at) VALUES ($1, $2, $3, $4)',
        [cleanEmail, otp, token, expiresAt]
      );
    } else {
      const store = db.getStore ? db.getStore() : null;
      if (store) {
        if (!store.password_resets) store.password_resets = [];
        store.password_resets.push({
          id: store.password_resets.length + 1,
          email: cleanEmail,
          otp,
          token,
          expires_at: expiresAt.toISOString(),
          used: false,
          created_at: new Date().toISOString(),
        });
        db.saveStore();
      }
    }

    // 4. Kirim email notifikasi kode OTP via Gmail SMTP
    const subject = `[ContentHub] Kode Verifikasi Reset Kata Sandi: ${otp}`;
    const bodyContent = `Kami menerima permintaan untuk mereset kata sandi akun ContentHub Anda (<strong>${user.email}</strong>).<br><br>Gunakan kode verifikasi 6 digit di bawah ini untuk mengonfirmasi dan membuat kata sandi baru Anda:`;
    const plainText = `Halo ${user.name},\n\nKami menerima permintaan untuk mereset kata sandi akun ContentHub Anda (${user.email}).\n\nKode Verifikasi Reset Sandi (OTP): ${otp}\n\nKode ini hanya berlaku selama 15 menit.\nJika Anda tidak pernah meminta reset kata sandi, abaikan email ini.\n\nSalam hangat,\nTim Keamanan ContentHub`;

    const htmlContent = generateEmailHtml({
      title: 'Permintaan Reset Kata Sandi',
      subtitle: 'Verifikasi identitas akun Anda untuk membuat kata sandi baru.',
      name: user.name,
      bodyContent,
      otpCode: otp,
      footerNote: 'Jika Anda tidak pernah meminta kode reset kata sandi ini, abaikan pesan ini. Akun Anda tetap terlindungi dan aman.',
    });

    let mailRes = null;
    try {
      mailRes = await sendEmailNotification(cleanEmail, subject, plainText, 'forgot_password', htmlContent);
    } catch (mailErr) {
      console.warn('⚠️  Pemberitahuan: Email tidak terkirim via SMTP:', mailErr.message);
      return res.status(502).json({
        success: false,
        message: `Gagal mengirim kode OTP ke ${cleanEmail}: ${mailErr.message}`,
      });
    }

    if (mailRes?.simulated || !mailRes?.delivered) {
      return res.status(503).json({
        success: false,
        simulated: true,
        email_delivered: false,
        message: 'Layanan pengiriman email (SMTP) server belum dikonfigurasi, sehingga kode OTP belum dapat dikirim ke Gmail. Hubungi admin untuk mengaktifkan SMTP di Pengaturan Email.',
      });
    }

    res.json({
      success: true,
      email_delivered: true,
      message: `Kode verifikasi OTP 6 digit berhasil dikirim ke ${cleanEmail}. Silakan periksa kotak masuk atau folder spam Anda.`,
      email: cleanEmail,
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ success: false, message: 'Gagal memproses permintaan reset kata sandi.', error: error.message });
  }
});

// POST /api/auth/reset-password (Verifikasi Kode OTP dan Terapkan Kata Sandi Baru)
app.post('/api/auth/reset-password', async (req, res) => {
  try {
    const { email, otp, new_password, confirm_password } = req.body;

    if (!email || !otp || !new_password) {
      return res.status(400).json({ success: false, message: 'Alamat email, kode verifikasi OTP, dan kata sandi baru wajib diisi.' });
    }

    if (new_password.length < 6) {
      return res.status(400).json({ success: false, message: 'Kata sandi baru minimal harus terdiri dari 6 karakter.' });
    }

    if (confirm_password && new_password !== confirm_password) {
      return res.status(400).json({ success: false, message: 'Konfirmasi kata sandi baru tidak cocok.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = String(otp).trim();

    // 1. Verifikasi kode OTP di database
    let resetRecord = null;
    if (db.isPostgres && db.isPostgres()) {
      const resOtp = await db.query(
        'SELECT * FROM password_resets WHERE LOWER(email) = LOWER($1) AND otp = $2 AND used = FALSE AND expires_at > NOW() ORDER BY id DESC LIMIT 1',
        [cleanEmail, cleanOtp]
      );
      if (resOtp.rows.length > 0) resetRecord = resOtp.rows[0];
    } else {
      const store = db.getStore ? db.getStore() : null;
      resetRecord = store?.password_resets?.find(
        (r) => r.email.toLowerCase() === cleanEmail && r.otp === cleanOtp && !r.used && new Date(r.expires_at) > new Date()
      );
    }

    if (!resetRecord) {
      return res.status(400).json({
        success: false,
        message: 'Kode verifikasi OTP salah atau sudah kedaluwarsa (berlaku 15 menit). Silakan minta kode baru.',
      });
    }

    // 2. Hash kata sandi baru dan perbarui di tabel users
    const newHashed = hashPassword(new_password);
    let updatedUser = null;

    if (db.isPostgres && db.isPostgres()) {
      const userRes = await db.query(
        'UPDATE users SET password = $1, updated_at = NOW() WHERE LOWER(email) = LOWER($2) RETURNING id, name, email',
        [newHashed, cleanEmail]
      );
      if (userRes.rows.length > 0) updatedUser = userRes.rows[0];

      // Tandai OTP telah digunakan
      await db.query('UPDATE password_resets SET used = TRUE WHERE id = $1', [resetRecord.id]);
    } else {
      const store = db.getStore ? db.getStore() : null;
      if (store) {
        const uIndex = store.users.findIndex((u) => u.email.toLowerCase() === cleanEmail);
        if (uIndex !== -1) {
          store.users[uIndex].password = newHashed;
          store.users[uIndex].updated_at = new Date().toISOString();
          updatedUser = store.users[uIndex];
        }
        resetRecord.used = true;
        db.saveStore();
      }
    }

    if (!updatedUser) {
      return res.status(404).json({ success: false, message: 'Akun pengguna tidak ditemukan di database.' });
    }

    // 3. Kirim email notifikasi bahwa reset sandi berhasil via Gmail SMTP
    const resetTime = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });
    const subject = '[ContentHub] Berhasil: Kata Sandi Akun Anda Telah Diperbarui';
    const bodyContent = `Kata sandi akun ContentHub Anda (<strong>${cleanEmail}</strong>) telah berhasil diperbarui pada <strong>${resetTime} WIB</strong>.<br><br>Sekarang Anda sudah dapat masuk kembali ke dashboard ContentHub dengan kata sandi baru Anda.`;
    const plainText = `Halo ${updatedUser.name},\n\nKata sandi akun ContentHub Anda (${cleanEmail}) telah berhasil direset pada ${resetTime} WIB.\n\nSekarang Anda sudah dapat masuk dengan kata sandi baru Anda.\n\nSalam hangat,\nTim Keamanan ContentHub`;

    const htmlContent = generateEmailHtml({
      title: 'Kata Sandi Berhasil Diperbarui',
      subtitle: 'Akun Anda telah diamankan dengan kata sandi baru.',
      name: updatedUser.name,
      bodyContent,
      footerNote: 'Jika bukan Anda yang melakukan reset kata sandi ini, segera hubungi customer service ContentHub.',
    });

    try {
      await sendEmailNotification(cleanEmail, subject, plainText, 'reset_password_success', htmlContent);
    } catch (e) {
      console.warn('⚠️  Peringatan pengiriman email konfirmasi reset password:', e.message);
    }

    res.json({
      success: true,
      message: 'Kata sandi Anda berhasil diperbarui! Silakan masuk dengan kata sandi baru Anda.',
    });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ success: false, message: 'Gagal memperbarui kata sandi.', error: error.message });
  }
});

// GET /api/auth/users (Admin: Kelola Pengguna)
app.get('/api/auth/users', async (req, res) => {
  try {
    const store = db.getStore ? db.getStore() : null;
    if (store) {
      const list = store.users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        phone: u.phone,
        business_name: u.business_name,
        industry: u.industry,
        avatar_url: u.avatar_url,
        created_at: u.created_at,
        updated_at: u.updated_at,
      }));
      return res.json({ success: true, count: list.length, data: list });
    }

    const result = await db.query('SELECT id, name, email, role, phone, business_name, industry, avatar_url, created_at, updated_at FROM users ORDER BY id ASC');
    res.json({ success: true, count: result.rows.length, data: result.rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal mengambil daftar pengguna', error: error.message });
  }
});

// POST /api/auth/users (Admin: Tambah Pengguna Baru)
app.post('/api/auth/users', async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      role = 'customer',
      phone = '',
      business_name = 'UMKM Mitra ContentHub',
      industry = 'Kuliner & F&B',
      avatar_url = null,
      email_notifications_enabled = true,
    } = req.body;

    const cleanName = String(name ?? '').trim();
    const cleanEmail = String(email ?? '').trim().toLowerCase();
    const rawPassword = String(password ?? '');

    if (!cleanName || !cleanEmail || !rawPassword) {
      return res.status(400).json({ success: false, message: 'Nama, email, dan password wajib diisi.' });
    }

    const cleanRole = ['customer', 'admin', 'editor'].includes(role) ? role : 'customer';
    const cleanPhone = String(phone ?? '').trim();
    const cleanBusinessName = String(business_name ?? '').trim() || 'UMKM Mitra ContentHub';
    const cleanIndustry = String(industry ?? '').trim() || 'Kuliner & F&B';
    const defaultAvatar = avatar_url || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&h=200&fit=crop';
    const notificationsAllowed = email_notifications_enabled !== false;

    const hashedPassword = hashPassword(rawPassword);
    const store = db.getStore ? db.getStore() : null;

    if (store) {
      const existing = store.users.find((u) => u.email.toLowerCase() === cleanEmail);
      if (existing) {
        return res.status(409).json({ success: false, message: 'Alamat email ini sudah terdaftar.' });
      }
      const newId = store.users.length ? Math.max(...store.users.map((u) => u.id)) + 1 : 1;
      const newUser = {
        id: newId,
        name: cleanName,
        email: cleanEmail,
        password: hashedPassword,
        role: cleanRole,
        phone: cleanPhone,
        business_name: cleanBusinessName,
        industry: cleanIndustry,
        avatar_url: defaultAvatar,
        email_verified: true,
        email_notifications_enabled: notificationsAllowed,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      store.users.push(newUser);
      db.saveStore();

      return res.status(201).json({ success: true, message: 'Pengguna baru berhasil ditambahkan.', data: newUser });
    }

    const existingPg = await db.query('SELECT id FROM users WHERE LOWER(email) = LOWER($1)', [cleanEmail]);
    if (existingPg.rows.length > 0) {
      return res.status(409).json({ success: false, message: 'Alamat email ini sudah terdaftar.' });
    }

    const result = await db.query(
      `INSERT INTO users (name, email, password, role, phone, business_name, industry, avatar_url, email_verified, email_notifications_enabled, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE, $9, NOW(), NOW())
       RETURNING id, name, email, role, phone, business_name, industry, avatar_url, email_notifications_enabled, created_at`,
      [cleanName, cleanEmail, hashedPassword, cleanRole, cleanPhone, cleanBusinessName, cleanIndustry, defaultAvatar, notificationsAllowed]
    );

    res.status(201).json({ success: true, message: 'Pengguna baru berhasil ditambahkan.', data: result.rows[0] });
  } catch (error) {
    if (error && error.code === '23505') {
      return res.status(409).json({ success: false, message: 'Alamat email ini sudah terdaftar.' });
    }
    res.status(500).json({ success: false, message: 'Gagal menambahkan pengguna.', error: error.message });
  }
});

// PUT /api/auth/users/:id (Admin: Edit Data Pengguna)
app.put('/api/auth/users/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, role, phone, business_name, industry, avatar_url, password } = req.body;

    const store = db.getStore ? db.getStore() : null;
    if (store) {
      const uIndex = store.users.findIndex((u) => u.id === parseInt(id, 10));
      if (uIndex === -1) {
        return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
      }
      if (name) store.users[uIndex].name = name.trim();
      if (email) store.users[uIndex].email = email.trim().toLowerCase();
      if (role) store.users[uIndex].role = role;
      if (phone !== undefined) store.users[uIndex].phone = phone.trim();
      if (business_name) store.users[uIndex].business_name = business_name.trim();
      if (industry) store.users[uIndex].industry = industry.trim();
      if (avatar_url) store.users[uIndex].avatar_url = avatar_url;
      if (password) store.users[uIndex].password = hashPassword(password);
      store.users[uIndex].updated_at = new Date().toISOString();
      db.saveStore();

      return res.json({ success: true, message: 'Data pengguna berhasil diperbarui.', data: store.users[uIndex] });
    }

    let query = `
      UPDATE users 
      SET name = COALESCE($1, name),
          email = COALESCE($2, email),
          role = COALESCE($3, role),
          phone = COALESCE($4, phone),
          business_name = COALESCE($5, business_name),
          industry = COALESCE($6, industry),
          avatar_url = COALESCE($7, avatar_url),
          updated_at = NOW()
    `;
    const params = [name, email, role, phone, business_name, industry, avatar_url];

    if (password) {
      query += `, password = $${params.length + 1}`;
      params.push(hashPassword(password));
    }
    query += ` WHERE id = $${params.length + 1} RETURNING id, name, email, role, phone, business_name, industry, avatar_url, updated_at;`;
    params.push(id);

    const result = await db.query(query, params);
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    }

    res.json({ success: true, message: 'Data pengguna berhasil diperbarui.', data: result.rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal memperbarui pengguna.', error: error.message });
  }
});

// DELETE /api/auth/users/:id (Admin: Hapus Pengguna)
app.delete('/api/auth/users/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const store = db.getStore ? db.getStore() : null;
    if (store) {
      const uIndex = store.users.findIndex((u) => u.id === parseInt(id, 10));
      if (uIndex === -1) {
        return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
      }
      const deleted = store.users.splice(uIndex, 1)[0];
      // Cascade delete orders and posts
      store.orders = store.orders.filter((o) => o.user_id !== parseInt(id, 10));
      store.content_posts = store.content_posts.filter((p) => p.user_id !== parseInt(id, 10));
      db.saveStore();

      return res.json({ success: true, message: `Akun pengguna ${deleted.name} berhasil dihapus.` });
    }

    const result = await db.query('DELETE FROM users WHERE id = $1 RETURNING id, name', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    }

    res.json({ success: true, message: `Akun pengguna ${result.rows[0].name} berhasil dihapus.` });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal menghapus pengguna.', error: error.message });
  }
});

// ==========================================
// 3. KATALOG PAKET SUBSCRIPTION (CRUD)
// ==========================================

// GET /api/products
app.get('/api/products', async (req, res) => {
  try {
    const activeOnly = req.query.all !== 'true';
    const store = db.getStore ? db.getStore() : null;
    if (store) {
      let plans = [...store.subscription_plans];
      if (activeOnly) plans = plans.filter((p) => p.is_active !== false && p.sku !== 'CH-ENT-Y');
      plans.sort((a, b) => parseFloat(a.price) - parseFloat(b.price));
      return res.json({ success: true, count: plans.length, data: plans });
    }

    let query = 'SELECT * FROM subscription_plans';
    if (activeOnly) {
      query += " WHERE is_active = true AND sku != 'CH-ENT-Y'";
    }
    query += ' ORDER BY price ASC';
    const result = await db.query(query);
    res.json({ success: true, count: result.rows.length, data: result.rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal mengambil katalog produk', error: error.message });
  }
});

// POST /api/products (Admin Create Tier)
app.post('/api/products', async (req, res) => {
  try {
    const { sku, name, description, price, billing_cycle = 'Bulanan', features = [], badge = null, is_hero = false, is_active = true } = req.body;

    if (!sku || !name || price === undefined) {
      return res.status(400).json({ success: false, message: 'SKU, nama paket, dan harga wajib diisi.' });
    }

    const store = db.getStore ? db.getStore() : null;
    if (store) {
      const newId = store.subscription_plans.length ? Math.max(...store.subscription_plans.map((p) => p.id)) + 1 : 1;
      const planObj = {
        id: newId,
        sku: sku.trim().toUpperCase(),
        name: name.trim(),
        description: description || '',
        price: parseFloat(price).toFixed(2),
        billing_cycle,
        features: Array.isArray(features) ? features : [features],
        badge,
        is_hero: Boolean(is_hero),
        is_active: Boolean(is_active),
        created_at: new Date().toISOString(),
      };
      store.subscription_plans.push(planObj);
      db.saveStore();

      return res.status(201).json({ success: true, message: 'Paket langganan baru berhasil ditambahkan.', data: planObj });
    }

    const insertQuery = `
      INSERT INTO subscription_plans (sku, name, description, price, billing_cycle, features, badge, is_hero, is_active)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *;
    `;
    const result = await db.query(insertQuery, [sku.trim().toUpperCase(), name.trim(), description, price, billing_cycle, JSON.stringify(features), badge, is_hero, is_active]);

    res.status(201).json({ success: true, message: 'Paket langganan baru berhasil ditambahkan.', data: result.rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal menambahkan paket langganan.', error: error.message });
  }
});

// PUT /api/products/:id (Admin Update Tier)
app.put('/api/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { sku, name, description, price, billing_cycle, features, badge, is_hero, is_active } = req.body;

    const store = db.getStore ? db.getStore() : null;
    if (store) {
      const pIndex = store.subscription_plans.findIndex((p) => p.id === parseInt(id, 10));
      if (pIndex === -1) {
        return res.status(404).json({ success: false, message: 'Paket tidak ditemukan.' });
      }
      if (sku) store.subscription_plans[pIndex].sku = sku.trim().toUpperCase();
      if (name) store.subscription_plans[pIndex].name = name.trim();
      if (description !== undefined) store.subscription_plans[pIndex].description = description;
      if (price !== undefined) store.subscription_plans[pIndex].price = parseFloat(price).toFixed(2);
      if (billing_cycle) store.subscription_plans[pIndex].billing_cycle = billing_cycle;
      if (features) store.subscription_plans[pIndex].features = Array.isArray(features) ? features : [features];
      if (badge !== undefined) store.subscription_plans[pIndex].badge = badge;
      if (is_hero !== undefined) store.subscription_plans[pIndex].is_hero = Boolean(is_hero);
      if (is_active !== undefined) store.subscription_plans[pIndex].is_active = Boolean(is_active);
      db.saveStore();

      return res.json({ success: true, message: 'Paket langganan berhasil diperbarui.', data: store.subscription_plans[pIndex] });
    }

    const query = `
      UPDATE subscription_plans
      SET sku = COALESCE($1, sku),
          name = COALESCE($2, name),
          description = COALESCE($3, description),
          price = COALESCE($4, price),
          billing_cycle = COALESCE($5, billing_cycle),
          features = COALESCE($6, features),
          badge = COALESCE($7, badge),
          is_hero = COALESCE($8, is_hero),
          is_active = COALESCE($9, is_active),
          updated_at = NOW()
      WHERE id = $10
      RETURNING *;
    `;
    const result = await db.query(query, [
      sku,
      name,
      description,
      price,
      billing_cycle,
      features ? JSON.stringify(features) : null,
      badge,
      is_hero,
      is_active,
      id,
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Paket langganan tidak ditemukan.' });
    }

    res.json({ success: true, message: 'Paket langganan berhasil diperbarui.', data: result.rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal memperbarui paket langganan.', error: error.message });
  }
});

// DELETE /api/products/:id (Admin Delete Tier)
app.delete('/api/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const store = db.getStore ? db.getStore() : null;
    if (store) {
      const pIndex = store.subscription_plans.findIndex((p) => p.id === parseInt(id, 10));
      if (pIndex === -1) {
        return res.status(404).json({ success: false, message: 'Paket tidak ditemukan.' });
      }
      const deleted = store.subscription_plans.splice(pIndex, 1)[0];
      db.saveStore();
      return res.json({ success: true, message: `Paket ${deleted.name} berhasil dihapus.` });
    }

    const result = await db.query('DELETE FROM subscription_plans WHERE id = $1 RETURNING id, name', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Paket tidak ditemukan.' });
    }
    res.json({ success: true, message: `Paket ${result.rows[0].name} berhasil dihapus.` });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal menghapus paket langganan.', error: error.message });
  }
});

// ==========================================
// 4. TRANSAKSI & PEMBUATAN ORDER (ORDERS)
// ==========================================

// Helper: Resolusi user_id valid dari payload/token JWT/database
async function resolveValidUserId(rawUserId, reqActor = null) {
  const parsedBody = rawUserId !== undefined && rawUserId !== null && rawUserId !== '' ? parseInt(rawUserId, 10) : NaN;
  const parsedActor = reqActor?.userId ? parseInt(reqActor.userId, 10) : NaN;
  let resolvedUserId = !isNaN(parsedBody) && parsedBody > 0 ? parsedBody : (!isNaN(parsedActor) && parsedActor > 0 ? parsedActor : null);

  if (db.isPostgres && db.isPostgres()) {
    try {
      if (resolvedUserId) {
        const uCheck = await db.query('SELECT id FROM users WHERE id = $1', [resolvedUserId]);
        if (uCheck.rows.length > 0) return uCheck.rows[0].id;
      }
      if (parsedActor && parsedActor !== resolvedUserId) {
        const aCheck = await db.query('SELECT id FROM users WHERE id = $1', [parsedActor]);
        if (aCheck.rows.length > 0) return aCheck.rows[0].id;
      }
      const firstU = await db.query('SELECT id FROM users ORDER BY id ASC LIMIT 1');
      return firstU.rows.length ? firstU.rows[0].id : 1;
    } catch (e) {
      return resolvedUserId || 1;
    }
  }

  return resolvedUserId || 1;
}

// Helper HTML email invoice & verifikasi pembayaran dengan logo ContentHub
function buildOrderInvoiceHtml({ title, subtitle, customerName, intro, orderNumber, planLabel, amountNum, channelLabel, statusLabel }) {
  return generateEmailHtml({
    title,
    subtitle,
    name: customerName,
    bodyContent: `
      <p>${escapeHtml(intro)}</p>
      <div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:18px;margin:18px 0;font-size:13px;line-height:1.7;">
        <div><strong>No. Pesanan:</strong> #${escapeHtml(orderNumber)}</div>
        ${planLabel ? `<div><strong>Paket:</strong> ${escapeHtml(planLabel)}</div>` : ''}
        <div><strong>Total Pembayaran:</strong> Rp ${Number(amountNum || 0).toLocaleString('id-ID')}</div>
        <div><strong>Metode:</strong> ${escapeHtml(channelLabel || 'Virtual Account')}</div>
        <div><strong>Status:</strong> ${escapeHtml(statusLabel)}</div>
      </div>
    `,
  });
}

// Helper: Kirim email aktivasi pembayaran berhasil (Midtrans Webhook / Admin Mark Paid)
async function sendOrderPaidNotification(orderIdentifier) {
  try {
    let order = null;
    const store = db.getStore ? db.getStore() : null;
    if (store) {
      const ord = store.orders.find((o) => o.order_number === orderIdentifier || o.id === parseInt(orderIdentifier, 10));
      if (ord) {
        const u = store.users.find((usr) => usr.id === ord.user_id);
        const p = store.subscription_plans.find((pl) => pl.id === ord.plan_id);
        order = {
          ...ord,
          customer_name: ord.customer_name || u?.name || 'Pelanggan ContentHub',
          customer_email: (ord.customer_email && !ord.customer_email.endsWith('@contenthub.id') ? ord.customer_email : u?.email) || '',
          email_notifications_enabled: u?.email_notifications_enabled !== false,
          plan_name: p?.name || 'Paket Langganan ContentHub',
          billing_cycle: p?.billing_cycle || '',
        };
      }
    } else {
      const isNum = /^\d+$/.test(String(orderIdentifier));
      const resOrd = await db.query(
        `SELECT o.*, COALESCE(NULLIF(o.customer_email, 'customer@contenthub.id'), u.email) AS resolved_email,
                COALESCE(o.customer_name, u.name, 'Pelanggan ContentHub') AS resolved_name,
                COALESCE(u.email_notifications_enabled, TRUE) AS email_notifications_enabled,
                sp.name AS plan_name, sp.billing_cycle
         FROM orders o
         LEFT JOIN users u ON o.user_id = u.id
         LEFT JOIN subscription_plans sp ON o.plan_id = sp.id
         WHERE ${isNum ? 'o.id = $1 OR o.order_number = $2' : 'o.order_number = $1'}
         LIMIT 1`,
        isNum ? [parseInt(orderIdentifier, 10), String(orderIdentifier)] : [String(orderIdentifier)]
      );
      if (resOrd.rows.length > 0) {
        const r = resOrd.rows[0];
        order = {
          ...r,
          customer_name: r.resolved_name,
          customer_email: r.resolved_email,
        };
      }
    }

    if (!order || !order.customer_email || order.email_notifications_enabled === false) {
      return { attempted: false };
    }

    const planLabel = order.billing_cycle ? `${order.plan_name} (${order.billing_cycle})` : (order.plan_name || 'Paket ContentHub');
    const subject = `Pembayaran Berhasil #${order.order_number} - ${order.plan_name || 'Paket ContentHub'}`;
    const bodyText = `Halo ${order.customer_name},\n\nPembayaran pesanan #${order.order_number} (${planLabel}) sebesar Rp ${Number(order.total_amount || 0).toLocaleString('id-ID')} telah lunas. Paket langganan Anda kini aktif di ContentHub.\n\nSalam,\nTim ContentHub`;
    const htmlContent = buildOrderInvoiceHtml({
      title: `Pembayaran Berhasil #${order.order_number}`,
      subtitle: 'Paket langganan ContentHub Anda kini aktif',
      customerName: order.customer_name,
      intro: 'Pembayaran Anda telah kami terima dan paket langganan ContentHub Anda kini aktif:',
      orderNumber: order.order_number,
      planLabel,
      amountNum: order.total_amount,
      channelLabel: order.payment_channel || order.payment_method,
      statusLabel: 'Lunas (Aktif)',
    });

    return await sendEmailNotification(order.customer_email, subject, bodyText, 'invoice', htmlContent);
  } catch (err) {
    console.warn('⚠️  Peringatan email aktivasi pembayaran:', err.message);
    return { attempted: true, delivered: false, error: err.message };
  }
}

// POST /api/orders (Buat Pesanan Baru)
app.post('/api/orders', async (req, res) => {
  try {
    const {
      user_id,
      plan_id,
      payment_method = 'midtrans',
      payment_channel,
      customer_name,
      customer_email,
      bank_provider = null,
    } = req.body;

    if (!plan_id) {
      return res.status(400).json({ success: false, message: 'Parameter plan_id wajib disertakan.' });
    }

    const reqActor = extractUserFromRequest(req);
    const resolvedUserId = await resolveValidUserId(user_id, reqActor);

    const store = db.getStore ? db.getStore() : null;
    let plan = null;
    let user = null;

    if (store) {
      plan = store.subscription_plans.find((p) => p.id === parseInt(plan_id, 10));
      user = store.users.find((u) => u.id === resolvedUserId);
    } else {
      const planRes = await db.query('SELECT * FROM subscription_plans WHERE id = $1', [plan_id]);
      if (planRes.rows.length > 0) plan = planRes.rows[0];
      const userRes = await db.query('SELECT * FROM users WHERE id = $1', [resolvedUserId]);
      if (userRes.rows.length > 0) user = userRes.rows[0];
    }

    if (!plan) {
      return res.status(404).json({ success: false, message: 'Paket langganan tidak ditemukan.' });
    }

    const finalCustomerName = customer_name || user?.name || 'Customer UMKM';
    const explicitEmail = customer_email && !String(customer_email).endsWith('@contenthub.id') ? customer_email : '';
    const finalCustomerEmail = explicitEmail || user?.email || '';
    const totalAmount = parseFloat(plan.price);
    const orderNumber = `ORD-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const initialStatus = totalAmount === 0 ? 'Paid' : 'Pending';
    const initialTrackingStatus = totalAmount === 0 ? 'lunas' : 'menunggu_pembayaran';
    const paidAt = totalAmount === 0 ? new Date().toISOString() : null;

    // Format deskripsi kanal pembayaran
    let resolvedChannel = payment_channel;
    if (!resolvedChannel) {
      if (payment_method === 'qris_static') resolvedChannel = 'QRIS Static ContentHub';
      else if (payment_method === 'bank_transfer') resolvedChannel = `Transfer Bank ${bank_provider || 'BCA'}`;
      else resolvedChannel = 'Midtrans Payment Gateway';
    }

    // Bangun petunjuk pembayaran sesuai kanal
    let paymentInstructions = null;
    if (totalAmount > 0) {
      if (payment_method === 'qris_static') {
        paymentInstructions = {
          method: 'qris_static',
          channel: 'QRIS BRImo - Firman Syah',
          nmid: 'ID1020261198301',
          merchant_name: 'FIRMAN SYAH (ContentHub)',
          qris_image_url: '/qris-bri-firman.jpg',
          instructions: 'Scan barcode QRIS BRImo di atas melalui m-Banking (BRImo, BCA, Mandiri, dll.) atau E-Wallet (GoPay, OVO, DANA, ShopeePay), lalu upload bukti transfer.',
          expired_in: '24 Jam'
        };
      } else if (payment_method === 'bank_transfer') {
        const bank = bank_provider === 'BRI' ? 'BRI' : 'BCA';
        const accountNo = bank === 'BRI' ? '7077 0100 3149 506' : '8271 9028 11';
        paymentInstructions = {
          method: 'bank_transfer',
          bank: bank,
          account_number: accountNo,
          account_holder: bank === 'BRI' ? 'FIRMAN SYAH' : 'PT ContentHub Media Indonesia',
          instructions: `Transfer tepat sebesar Rp ${totalAmount.toLocaleString('id-ID')} ke rekening ${bank} di atas a.n. ${bank === 'BRI' ? 'FIRMAN SYAH' : 'PT ContentHub Media Indonesia'}, lalu foto/tangkapan layar struk transfer dan upload bukti pada halaman pesanan.`,
          expired_in: '24 Jam'
        };
      } else {
        paymentInstructions = {
          method: 'midtrans',
          channel: resolvedChannel,
          type: 'automated',
          instructions: 'Selesaikan pembayaran pada popup resmi Midtrans. Transaksi akan terverifikasi secara otomatis.',
          expired_in: '24 Jam'
        };
      }
    }

    if (store) {
      const newOrderId = store.orders.length ? Math.max(...store.orders.map((o) => o.id)) + 1 : 1;
      const orderObj = {
        id: newOrderId,
        order_number: orderNumber,
        user_id: resolvedUserId,
        customer_name: finalCustomerName,
        customer_email: finalCustomerEmail,
        plan_id: plan.id,
        total_amount: totalAmount.toFixed(2),
        status: initialStatus,
        payment_method,
        payment_channel: resolvedChannel,
        bank_provider: bank_provider || null,
        payment_proof_url: null,
        tracking_status: initialTrackingStatus,
        paid_at: paidAt,
        created_at: new Date().toISOString(),
      };
      store.orders.unshift(orderObj);

      const newItemId = store.order_items.length ? Math.max(...store.order_items.map((i) => i.id)) + 1 : 1;
      const itemObj = {
        id: newItemId,
        order_id: newOrderId,
        plan_id: plan.id,
        item_name: `${plan.name} (${plan.billing_cycle})`,
        price: totalAmount.toFixed(2),
        quantity: 1,
        subtotal: totalAmount.toFixed(2),
        created_at: new Date().toISOString(),
      };
      store.order_items.push(itemObj);
      db.saveStore();

      // Send invoice email notification
      try {
        const invoiceSubject = `Invoice Pemesanan #${orderNumber} - Paket ${plan.name}`;
        const invoiceBody = `Halo ${finalCustomerName},\n\nPesanan langganan Anda telah berhasil dibuat!\n\nNo. Pesanan: #${orderNumber}\nPaket: ${plan.name} (${plan.billing_cycle})\nTotal Pembayaran: Rp ${totalAmount.toLocaleString('id-ID')}\nMetode: ${resolvedChannel}\nStatus Tracking: ${initialTrackingStatus}\n\nTerima kasih telah menggunakan ContentHub!\nTim Keuangan ContentHub`;
        const invoiceHtml = buildOrderInvoiceHtml({
          title: `Invoice Pemesanan #${orderNumber}`,
          subtitle: `Paket ${plan.name} (${plan.billing_cycle})`,
          customerName: finalCustomerName,
          intro: 'Pesanan langganan Anda telah berhasil dibuat dengan rincian sebagai berikut:',
          orderNumber,
          planLabel: `${plan.name} (${plan.billing_cycle})`,
          amountNum: totalAmount,
          channelLabel: resolvedChannel,
          statusLabel: initialTrackingStatus,
        });
        await sendEmailNotification(finalCustomerEmail, invoiceSubject, invoiceBody, 'invoice', invoiceHtml);
      } catch (mailErr) {
        console.warn('Gagal kirim email invoice:', mailErr.message);
      }

      return res.status(201).json({
        success: true,
        message: totalAmount === 0 ? 'Aktivasi paket Free ContentHub berhasil!' : 'Pesanan langganan berhasil dibuat. Silakan selesaikan pembayaran.',
        data: {
          order: orderObj,
          items: [itemObj],
          payment_instructions: paymentInstructions,
        },
      });
    }

    const insertOrderQuery = `
      INSERT INTO orders (order_number, user_id, customer_name, customer_email, plan_id, total_amount, status, payment_method, payment_channel, bank_provider, payment_proof_url, tracking_status, paid_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING *;
    `;
    const orderRes = await db.query(insertOrderQuery, [
      orderNumber,
      resolvedUserId,
      finalCustomerName,
      finalCustomerEmail,
      plan.id,
      totalAmount,
      initialStatus,
      payment_method,
      resolvedChannel,
      bank_provider || null,
      null,
      initialTrackingStatus,
      paidAt,
    ]);
    const createdOrder = orderRes.rows[0];

    const insertItemQuery = `
      INSERT INTO order_items (order_id, plan_id, item_name, price, quantity, subtotal)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *;
    `;
    const itemRes = await db.query(insertItemQuery, [createdOrder.id, plan.id, `${plan.name} (${plan.billing_cycle})`, totalAmount, 1, totalAmount]);

    try {
      const invoiceSubject = `Invoice Pemesanan #${orderNumber} - Paket ${plan.name}`;
      const invoiceBody = `Halo ${finalCustomerName},\n\nPesanan langganan Anda telah berhasil dibuat!\n\nNo. Pesanan: #${orderNumber}\nPaket: ${plan.name} (${plan.billing_cycle})\nTotal Pembayaran: Rp ${totalAmount.toLocaleString('id-ID')}\nMetode: ${resolvedChannel}\nStatus Tracking: ${initialTrackingStatus}\n\nTerima kasih telah menggunakan ContentHub!\nTim Keuangan ContentHub`;
      const invoiceHtml = buildOrderInvoiceHtml({
        title: `Invoice Pemesanan #${orderNumber}`,
        subtitle: `Paket ${plan.name} (${plan.billing_cycle})`,
        customerName: finalCustomerName,
        intro: 'Pesanan langganan Anda telah berhasil dibuat dengan rincian sebagai berikut:',
        orderNumber,
        planLabel: `${plan.name} (${plan.billing_cycle})`,
        amountNum: totalAmount,
        channelLabel: resolvedChannel,
        statusLabel: initialTrackingStatus,
      });
      await sendEmailNotification(finalCustomerEmail, invoiceSubject, invoiceBody, 'invoice', invoiceHtml);
    } catch (mailErr) {
      console.warn('Gagal kirim email invoice order:', mailErr.message);
    }

    res.status(201).json({
      success: true,
      message: totalAmount === 0 ? 'Aktivasi paket Free ContentHub berhasil!' : 'Pesanan langganan berhasil dibuat.',
      data: {
        order: createdOrder,
        items: itemRes.rows,
        payment_instructions: paymentInstructions,
      },
    });
  } catch (error) {
    console.error('Order creation error:', error);
    res.status(500).json({ success: false, message: 'Gagal membuat pesanan.', error: error.message });
  }
});

// ==========================================
// ENDPOINT MIDTRANS (SISIPAN BARU)
// ==========================================

// POST /api/payment/midtrans/create (Buat Snap Token)
app.post('/api/payment/midtrans/create', async (req, res) => {
  try {
    const { order_id } = req.body;
    if (!order_id) {
      return res.status(400).json({ success: false, message: 'order_id wajib dikirim.' });
    }

    let order = null;
    const store = db.getStore ? db.getStore() : null;

    // 1. Ambil data order dari Database / Memory
    if (store) {
      order = store.orders.find(o => o.order_number === order_id || o.id === parseInt(order_id, 10));
    } else {
      const isNumeric = !isNaN(parseInt(order_id, 10)) && /^\d+$/.test(String(order_id).trim());
      const query = isNumeric
        ? `SELECT * FROM orders WHERE id = $1 OR order_number = $2`
        : `SELECT * FROM orders WHERE order_number = $1`;
      const params = isNumeric ? [parseInt(order_id, 10), String(order_id)] : [String(order_id)];
      const result = await db.query(query, params);
      if (result.rows.length > 0) order = result.rows[0];
    }

    if (!order) return res.status(404).json({ success: false, message: 'Order tidak ditemukan.' });
    if (order.status === 'Paid') return res.status(400).json({ success: false, message: 'Order ini sudah dibayar.' });

    // 2. Minta Token ke Midtrans
    const parameter = {
      transaction_details: {
        order_id: order.order_number, // Gunakan order_number (string unik)
        gross_amount: Math.round(parseFloat(order.total_amount)), // Midtrans butuh integer
      },
      customer_details: {
        first_name: order.customer_name || 'Pelanggan ContentHub',
        email: order.customer_email || 'customer@contenthub.id',
      }
    };

    const transaction = await snap.createTransaction(parameter);
    
    // 3. Kirim token ke frontend
    res.json({
      success: true,
      token: transaction.token,
      redirect_url: transaction.redirect_url,
    });

  } catch (error) {
    console.error('Midtrans Create Error:', error);
    res.status(500).json({ success: false, message: 'Gagal membuat transaksi Midtrans', error: error.message });
  }
});

// POST /api/payment/midtrans/notification (Webhook Midtrans)
app.post('/api/payment/midtrans/notification', async (req, res) => {
  try {
    const notification = req.body;
    
    // 1. Verifikasi Signature (SHA512)
    const signatureInput = notification.order_id + notification.status_code + notification.gross_amount + process.env.MIDTRANS_SERVER_KEY;
    const expectedSignature = crypto.createHash('sha512').update(signatureInput).digest('hex');

    if (notification.signature_key !== expectedSignature) {
      console.warn('Midtrans Webhook: Signature tidak valid!');
      return res.status(403).json({ message: 'Invalid signature' });
    }

    // 2. Cek Status Transaksi
    if (notification.transaction_status === 'settlement' || 
       (notification.transaction_status === 'capture' && notification.fraud_status === 'accept')) {
        
        // Panggil logika update status yang sudah ada di server.js
        const orderId = notification.order_id;
        const paidAt = new Date().toISOString();
        const store = db.getStore ? db.getStore() : null;

        if (store) {
          const oIndex = store.orders.findIndex((o) => o.order_number === orderId || o.id === parseInt(orderId, 10));
          if (oIndex !== -1) {
            store.orders[oIndex].status = 'Paid';
            store.orders[oIndex].paid_at = paidAt;
            db.saveStore();
          }
        } else {
          await db.query(`UPDATE orders SET status = 'Paid', paid_at = $1 WHERE order_number = $2 OR id::text = $2`, [paidAt, orderId]);
        }
        await sendOrderPaidNotification(orderId);
        console.log(`[Midtrans] Order #${orderId} BERHASIL DIBAYAR.`);
    }

    // 3. Selalu balas 200 OK agar Midtrans tidak mengirim ulang notifikasi
    res.status(200).json({ status: 'OK' });
  } catch (error) {
    console.error('Midtrans Webhook Error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==========================================

// GET /api/orders (Riwayat Pesanan)
app.get('/api/orders', async (req, res) => {
  try {
    const { user_id } = req.query;
    const store = db.getStore ? db.getStore() : null;

    if (store) {
      let orders = [...store.orders];
      if (user_id) {
        orders = orders.filter((o) => o.user_id === parseInt(user_id, 10));
      }
      const mapped = orders.map((o) => {
        const user = store.users.find((u) => u.id === o.user_id) || {};
        const plan = store.subscription_plans.find((p) => p.id === o.plan_id) || {};
        return {
          ...o,
          customer_name: o.customer_name || user.name || 'Pelanggan',
          customer_email: o.customer_email || user.email || '',
          plan_name: plan.name || 'ContentHub Package',
          billing_cycle: plan.billing_cycle || 'Bulanan',
        };
      });
      return res.json({ success: true, count: mapped.length, data: mapped });
    }

    let query = `
      SELECT o.*, u.name AS customer_name, u.email AS customer_email, sp.name AS plan_name, sp.billing_cycle
      FROM orders o
      LEFT JOIN users u ON o.user_id = u.id
      LEFT JOIN subscription_plans sp ON o.plan_id = sp.id
    `;
    const params = [];
    const parsedUserId = user_id && user_id !== 'undefined' && user_id !== 'null' && !isNaN(parseInt(user_id, 10)) ? parseInt(user_id, 10) : null;
    if (parsedUserId) {
      query += ` WHERE o.user_id = $1`;
      params.push(parsedUserId);
    }
    query += ` ORDER BY o.created_at DESC;`;

    const result = await db.query(query, params);
    res.json({ success: true, count: result.rows.length, data: result.rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal mengambil riwayat pesanan', error: error.message });
  }
});

// GET /api/orders/:id
app.get('/api/orders/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const store = db.getStore ? db.getStore() : null;

    if (store) {
      const order = store.orders.find((o) => o.id === parseInt(id, 10) || o.order_number === id);
      if (!order) {
        return res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan' });
      }
      const user = store.users.find((u) => u.id === order.user_id) || {};
      const plan = store.subscription_plans.find((p) => p.id === order.plan_id) || {};
      const items = store.order_items.filter((i) => i.order_id === order.id);

      return res.json({
        success: true,
        data: {
          ...order,
          customer_name: order.customer_name || user.name,
          customer_email: order.customer_email || user.email,
          customer_phone: user.phone || '085299887766',
          plan_name: plan.name,
          plan_sku: plan.sku,
          plan_price: plan.price,
          billing_cycle: plan.billing_cycle,
          features: plan.features,
          items,
        },
      });
    }

    const isNumeric = /^\d+$/.test(id);
    const query = `
      SELECT o.*, u.name AS customer_name, u.email AS customer_email, u.phone AS customer_phone,
             COALESCE(sp.id, o.plan_id) AS plan_id,
             COALESCE(sp.name, 'Paket Langganan ContentHub') AS plan_name,
             sp.sku AS plan_sku, sp.price AS plan_price,
             COALESCE(sp.billing_cycle, '1 Siklus') AS billing_cycle,
             sp.features
      FROM orders o
      LEFT JOIN users u ON o.user_id = u.id
      LEFT JOIN subscription_plans sp ON o.plan_id = sp.id
      WHERE ${isNumeric ? 'o.id = $1 OR o.order_number = $1' : 'o.order_number = $1'}
    `;
    const orderRes = await db.query(query, [id]);
    if (orderRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan' });
    }
    const order = orderRes.rows[0];
    const itemsRes = await db.query('SELECT * FROM order_items WHERE order_id = $1', [order.id]);

    res.json({ success: true, data: { ...order, items: itemsRes.rows } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal mengambil detail pesanan', error: error.message });
  }
});

// PATCH /api/orders/:id/status (Admin Update Status)
app.patch('/api/orders/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ['Pending', 'Paid', 'Cancelled'];
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: `Status tidak valid. Pilih dari: ${validStatuses.join(', ')}` });
    }

    const paidAt = status === 'Paid' ? new Date().toISOString() : null;
    const trackingStatus = status === 'Paid' ? 'lunas' : (status === 'Cancelled' ? 'ditolak' : 'menunggu_pembayaran');
    const store = db.getStore ? db.getStore() : null;

    if (store) {
      const oIndex = store.orders.findIndex((o) => o.id === parseInt(id, 10) || o.order_number === id);
      if (oIndex === -1) {
        return res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan' });
      }
      store.orders[oIndex].status = status;
      store.orders[oIndex].tracking_status = trackingStatus;
      store.orders[oIndex].paid_at = paidAt;
      db.saveStore();

      if (status === 'Paid') {
        await sendOrderPaidNotification(store.orders[oIndex].order_number || store.orders[oIndex].id);
      }

      return res.json({
        success: true,
        message: `Status pesanan #${store.orders[oIndex].order_number} berhasil diubah menjadi ${status}.`,
        data: store.orders[oIndex],
      });
    }

    const orderIdNum = !isNaN(parseInt(id, 10)) ? parseInt(id, 10) : -1;
    const orderIdStr = String(id);

    const query = `
      UPDATE orders 
      SET status = $1, paid_at = $2, tracking_status = $3
      WHERE id = $4 OR order_number = $5
      RETURNING *;
    `;
    const result = await db.query(query, [status, paidAt, trackingStatus, orderIdNum, orderIdStr]);
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Order tidak ditemukan' });
    }

    if (status === 'Paid') {
      await sendOrderPaidNotification(result.rows[0].order_number || result.rows[0].id);
    }

    res.json({
      success: true,
      message: `Status pesanan #${result.rows[0].order_number} berhasil diubah menjadi ${status}.`,
      data: result.rows[0],
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal mengubah status pesanan', error: error.message });
  }
});

// POST /api/orders/:id/upload-proof (Unggah Bukti Transfer QRIS / Bank)
app.post('/api/orders/:id/upload-proof', upload.single('proof'), async (req, res) => {
  try {
    const { id } = req.params;
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'File gambar bukti transfer wajib diunggah.' });
    }

    const proofUrl = `/uploads/${req.file.filename}`;
    const store = db.getStore ? db.getStore() : null;
    const orderIdNum = !isNaN(parseInt(id, 10)) ? parseInt(id, 10) : -1;
    const orderIdStr = String(id);

    if (store) {
      const oIndex = store.orders.findIndex((o) => o.id === orderIdNum || o.order_number === orderIdStr);
      if (oIndex === -1) {
        return res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan.' });
      }
      store.orders[oIndex].payment_proof_url = proofUrl;
      store.orders[oIndex].tracking_status = 'menunggu_verifikasi';
      db.saveStore();
      return res.json({
        success: true,
        message: 'Bukti transfer berhasil diunggah! Status pesanan kini menunggu verifikasi admin.',
        data: store.orders[oIndex],
      });
    }

    const query = `
      UPDATE orders
      SET payment_proof_url = $1, tracking_status = 'menunggu_verifikasi'
      WHERE id = $2 OR order_number = $3
      RETURNING *;
    `;
    const result = await db.query(query, [proofUrl, orderIdNum, orderIdStr]);
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan.' });
    }

    res.json({
      success: true,
      message: 'Bukti transfer berhasil diunggah! Status pesanan kini menunggu verifikasi admin.',
      data: result.rows[0],
    });
  } catch (err) {
    console.error('Upload proof error:', err);
    res.status(500).json({ success: false, message: 'Gagal mengunggah bukti transfer.', error: err.message });
  }
});

// PATCH /api/orders/:id/verify (Panel Verifikasi Admin: Terima / Tolak)
app.patch('/api/orders/:id/verify', async (req, res) => {
  try {
    const { id } = req.params;
    const { action, notes = '' } = req.body; // action: 'approve' | 'reject'
    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Aksi tidak valid. Pilih "approve" atau "reject".' });
    }

    const isApprove = action === 'approve';
    const newTrackingStatus = isApprove ? 'lunas' : 'ditolak';
    const newStatus = isApprove ? 'Paid' : 'Cancelled';
    const paidAt = isApprove ? new Date().toISOString() : null;

    const store = db.getStore ? db.getStore() : null;
    const orderIdNum = !isNaN(parseInt(id, 10)) ? parseInt(id, 10) : -1;
    const orderIdStr = String(id);

    let updatedOrder = null;
    if (store) {
      const oIndex = store.orders.findIndex((o) => o.id === orderIdNum || o.order_number === orderIdStr);
      if (oIndex === -1) {
        return res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan.' });
      }
      store.orders[oIndex].tracking_status = newTrackingStatus;
      store.orders[oIndex].status = newStatus;
      store.orders[oIndex].paid_at = paidAt;
      if (notes) store.orders[oIndex].admin_notes = notes;
      db.saveStore();
      updatedOrder = store.orders[oIndex];
    } else {
      const query = `
        UPDATE orders
        SET tracking_status = $1, status = $2, paid_at = $3
        WHERE id = $4 OR order_number = $5
        RETURNING *;
      `;
      const result = await db.query(query, [newTrackingStatus, newStatus, paidAt, orderIdNum, orderIdStr]);
      if (result.rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan.' });
      }
      updatedOrder = result.rows[0];
    }

    // Kirim notifikasi jika disetujui
    if (isApprove && updatedOrder) {
      try {
        const invoiceSubject = `Pembayaran Dikonfirmasi #${updatedOrder.order_number} - Paket Anda Telah Aktif`;
        const invoiceBody = `Halo ${updatedOrder.customer_name},\n\nPembayaran Anda untuk pesanan #${updatedOrder.order_number} sebesar Rp ${parseFloat(updatedOrder.total_amount).toLocaleString('id-ID')} telah BERHASIL DIVERIFIKASI oleh Admin ContentHub!\n\nStatus: Lunas\nMetode: ${updatedOrder.payment_channel || updatedOrder.payment_method}\n\nSeluruh hak akses fitur paket langganan Anda telah aktif di workspace.\n\nTerima kasih,\nTim Keuangan ContentHub`;
        const invoiceHtml = buildOrderInvoiceHtml({
          title: `Pembayaran Dikonfirmasi #${updatedOrder.order_number}`,
          subtitle: 'Paket langganan ContentHub Anda kini aktif',
          customerName: updatedOrder.customer_name,
          intro: 'Pembayaran Anda telah berhasil diverifikasi oleh Admin ContentHub. Seluruh hak akses fitur paket langganan Anda telah aktif di workspace:',
          orderNumber: updatedOrder.order_number,
          planLabel: updatedOrder.plan_name || '',
          amountNum: updatedOrder.total_amount,
          channelLabel: updatedOrder.payment_channel || updatedOrder.payment_method,
          statusLabel: 'Lunas (Aktif)',
        });
        await sendEmailNotification(updatedOrder.customer_email, invoiceSubject, invoiceBody, 'invoice', invoiceHtml);
      } catch (e) {
        console.warn('Gagal kirim email verifikasi:', e);
      }
    }

    res.json({
      success: true,
      message: isApprove
        ? `Pesanan #${updatedOrder.order_number} berhasil disetujui (Lunas)! Paket pengguna langsung aktif.`
        : `Pesanan #${updatedOrder.order_number} telah ditolak.`,
      data: updatedOrder,
    });
  } catch (err) {
    console.error('Order verify error:', err);
    res.status(500).json({ success: false, message: 'Gagal memproses verifikasi pesanan.', error: err.message });
  }
});

// ==========================================
// TIER MANAGEMENT & ACCESS VALIDATION HELPERS
// (Free, Pro, Plus, Admin)
// ==========================================

async function getUserSubscriptionTier(userId) {
  const resolvedId = parseInt(userId, 10);
  if (!resolvedId) return 'free';

  try {
    // 1. Cek role admin
    let user = null;
    if (db.isPostgres && db.isPostgres()) {
      const uRes = await db.query('SELECT role, email_notifications_enabled FROM users WHERE id = $1', [resolvedId]);
      if (uRes.rows.length > 0) user = uRes.rows[0];
    } else {
      const store = db.getStore ? db.getStore() : null;
      user = store?.users?.find((u) => u.id === resolvedId);
    }

    if (user && user.role === 'admin') {
      return 'admin';
    }

    // 2. Cek transaksi Paid paling baru
    let paidOrder = null;
    if (db.isPostgres && db.isPostgres()) {
      const oRes = await db.query(
        `SELECT o.plan_id, sp.name, sp.sku, sp.billing_cycle
         FROM orders o
         JOIN subscription_plans sp ON o.plan_id = sp.id
         WHERE o.user_id = $1 AND o.status = 'Paid'
         ORDER BY o.id DESC
         LIMIT 1`,
        [resolvedId]
      );
      if (oRes.rows.length > 0) paidOrder = oRes.rows[0];
    } else {
      const store = db.getStore ? db.getStore() : null;
      if (store && store.orders) {
        const o = store.orders.find((ord) => ord.user_id === resolvedId && ord.status === 'Paid');
        if (o) {
          const p = store.subscription_plans?.find((pl) => pl.id === o.plan_id);
          paidOrder = { plan_id: o.plan_id, name: p?.name, sku: p?.sku, billing_cycle: p?.billing_cycle };
        }
      }
    }

    if (!paidOrder) return 'free';

    const pName = (paidOrder.name || '').toLowerCase();
    const pSku = (paidOrder.sku || '').toLowerCase();
    const pCycle = (paidOrder.billing_cycle || '').toLowerCase();

    // Plus tier (Masa aktif 1 tahun, notifikasi otomatis aktif)
    if (paidOrder.plan_id === 3 || pName.includes('plus') || pSku.includes('plus') || pCycle.includes('tahun')) {
      return 'plus';
    }

    // Pro tier (Masa aktif 3 bulan / bulanan, kalender unlimited + drag-drop + all templates)
    if (paidOrder.plan_id === 2 || pName.includes('pro') || pSku.includes('pro') || pName.includes('starter') || pCycle.includes('bulan')) {
      return 'pro';
    }

    return 'free';
  } catch (err) {
    console.error('Error determining user tier:', err.message);
    return 'free';
  }
}

// Menghitung jumlah agenda pengguna pada minggu yang bersangkutan (Senin s/d Minggu)
async function getWeeklyAgendaCountForUser(userId, targetDate = new Date()) {
  const resolvedId = parseInt(userId, 10);
  if (!resolvedId) return 0;

  try {
    const d = new Date(targetDate);
    const day = d.getDay(); // 0 = Minggu
    const diffToMonday = d.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(d);
    monday.setDate(diffToMonday);
    monday.setHours(0, 0, 0, 0);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 7);

    const startIso = monday.toISOString();
    const endIso = sunday.toISOString();

    let count = 0;
    if (db.isPostgres && db.isPostgres()) {
      const qPosts = await db.query(
        'SELECT COUNT(*)::int AS count FROM content_posts WHERE user_id = $1 AND scheduled_at >= $2 AND scheduled_at < $3',
        [resolvedId, startIso, endIso]
      );
      const qSched = await db.query(
        'SELECT COUNT(*)::int AS count FROM schedules WHERE user_id = $1 AND start_time >= $2 AND start_time < $3',
        [resolvedId, startIso, endIso]
      );
      count = Math.max(qPosts.rows[0]?.count || 0, qSched.rows[0]?.count || 0);
    } else {
      const store = db.getStore ? db.getStore() : null;
      const postsCount = (store?.content_posts || []).filter((p) => p.user_id === resolvedId && p.scheduled_at >= startIso && p.scheduled_at < endIso).length;
      const schedCount = (store?.schedules || []).filter((s) => s.user_id === resolvedId && s.start_time >= startIso && s.start_time < endIso).length;
      count = Math.max(postsCount, schedCount);
    }
    return count;
  } catch (err) {
    console.error('Error counting weekly agendas:', err.message);
    return 0;
  }
}

// GET /api/auth/user-tier (Mendapatkan Status Tier & Hak Akses Fitur)
app.get('/api/auth/user-tier', async (req, res) => {
  try {
    const userId = req.query.user_id || req.query.id;
    if (!userId) {
      return res.status(400).json({ success: false, message: 'Parameter user_id diperlukan' });
    }
    const resolvedId = parseInt(userId, 10);
    const tier = await getUserSubscriptionTier(resolvedId);
    const weeklyCount = await getWeeklyAgendaCountForUser(resolvedId);

    const isFree = tier === 'free';
    const isPro = tier === 'pro';
    const isPlus = tier === 'plus' || tier === 'admin';
    const isAdmin = tier === 'admin';

    res.json({
      success: true,
      data: {
        tier,
        is_free: isFree,
        is_pro: isPro,
        is_plus: isPlus,
        is_admin: isAdmin,
        weekly_agenda_count: weeklyCount,
        weekly_agenda_limit: isFree ? 3 : null,
        limit_reached: isFree && weeklyCount >= 3,
        permissions: {
          calendar_unlimited: !isFree,
          drag_drop_planner: isPro || isPlus || isAdmin,
          all_templates: isPro || isPlus || isAdmin,
          automatic_notifications: isPro || isPlus || isAdmin,
        },
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal mengambil informasi tier', error: error.message });
  }
});

// GET /api/notifications/unsubscribe (Pencabutan Izin Notifikasi Email Pengguna)
app.get('/api/notifications/unsubscribe', async (req, res) => {
  try {
    const { email, userId } = req.query;
    if (!email && !userId) {
      return res.status(400).send('Parameter email atau userId diperlukan.');
    }

    if (db.isPostgres && db.isPostgres()) {
      if (email) {
        await db.query('UPDATE users SET email_notifications_enabled = FALSE, updated_at = NOW() WHERE LOWER(email) = LOWER($1)', [email.trim()]);
      } else if (userId) {
        await db.query('UPDATE users SET email_notifications_enabled = FALSE, updated_at = NOW() WHERE id = $1', [parseInt(userId, 10)]);
      }
    }

    const store = db.getStore ? db.getStore() : null;
    if (store && store.users) {
      const u = store.users.find(
        (usr) => (email && usr.email.toLowerCase() === email.trim().toLowerCase()) || (userId && usr.id === parseInt(userId, 10))
      );
      if (u) {
        u.email_notifications_enabled = false;
        db.saveStore();
      }
    }

    res.send(`
      <!DOCTYPE html>
      <html lang="id">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Berhasil Berhenti Berlangganan - ContentHub</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f8fafc; color: #1e293b; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; box-sizing: border-box; }
          .card { background: white; max-width: 480px; width: 100%; padding: 40px; border-radius: 24px; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.05); text-align: center; border: 1px solid #e2e8f0; }
          .icon { width: 64px; height: 64px; border-radius: 50%; background: #ecfdf5; color: #059669; display: inline-flex; align-items: center; justify-content: center; font-size: 32px; margin-bottom: 20px; font-weight: bold; }
          h1 { font-size: 22px; font-weight: 800; margin: 0 0 12px; color: #0f172a; }
          p { font-size: 14px; line-height: 1.6; color: #64748b; margin: 0 0 24px; }
          .btn { display: inline-block; background: #005da7; color: white; padding: 12px 28px; border-radius: 12px; text-decoration: none; font-weight: 700; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="icon">✓</div>
          <h1>Izin Notifikasi Berhasil Dicabut</h1>
          <p>Anda telah berhasil berhenti berlangganan pengingat jadwal otomatis dari ContentHub. Anda dapat mengaktifkannya kembali kapan saja melalui menu <strong>Pengaturan Profil</strong> di dalam Workspace.</p>
          <a href="/" class="btn">Kembali ke ContentHub</a>
        </div>
      </body>
      </html>
    `);
  } catch (err) {
    res.status(500).send('Gagal memproses permohonan berhenti berlangganan: ' + err.message);
  }
});

// ==========================================
// BACKGROUND & SERVERLESS NOTIFICATION ENGINE (GMAIL / SMTP)
// Mendukung konfirmasi penjadwalan + pengingat H-30 menit & saat jam tayang
// ==========================================

function buildScheduleEmailHtml({
  badgeText,
  headerBg = 'linear-gradient(135deg, #005da7 0%, #0284c7 100%)',
  accentColor = '#005da7',
  headline,
  subheadline,
  introText,
  userName,
  title,
  formattedDate,
  platform,
  category = '',
  statusLabel = '',
  description,
  calendarUrl,
  footerInfo,
  unsubscribeUrl,
}) {
  const logoUrl = getEmailLogoUrl();
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background: #f1f5f9; margin: 0; padding: 24px; color: #1e293b; }
    .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 20px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.05); }
    .header { background: ${headerBg}; padding: 30px 28px; text-align: center; color: #ffffff; }
    .badge { display: inline-block; background: rgba(255,255,255,0.22); padding: 5px 14px; border-radius: 999px; font-size: 11px; font-weight: 800; letter-spacing: 0.8px; text-transform: uppercase; margin-bottom: 12px; }
    .content { padding: 30px 28px; }
    .card-agenda { background: #f8fafc; border: 1px solid #e2e8f0; border-left: 5px solid ${accentColor}; border-radius: 12px; padding: 20px; margin: 20px 0; }
    .title { font-size: 18px; font-weight: 800; color: #0f172a; margin: 0 0 12px; }
    .btn { display: inline-block; background: ${accentColor}; color: #ffffff !important; padding: 14px 30px; border-radius: 12px; font-weight: 800; font-size: 14px; text-decoration: none; margin: 16px 0 8px; }
    .footer { padding: 22px 28px; background: #f8fafc; border-top: 1px solid #e2e8f0; text-align: center; font-size: 12px; color: #64748b; line-height: 1.6; }
    .unsub-link { color: #475569; text-decoration: underline; font-weight: 600; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <table align="center" cellpadding="0" cellspacing="0" style="margin: 0 auto 14px auto;">
        <tr>
          <td style="vertical-align: middle; padding-right: 10px;">
            <div style="width: 38px; height: 38px; background-color: #ffffff; border-radius: 11px; padding: 3px; box-shadow: 0 4px 10px rgba(0,0,0,0.16);">
              <img src="${logoUrl}" alt="ContentHub" width="32" height="32" style="display: block; border-radius: 8px;" />
            </div>
          </td>
          <td style="vertical-align: middle; text-align: left;">
            <div style="font-size: 16px; font-weight: 800; color: #ffffff; letter-spacing: -0.3px;">ContentHub</div>
            <div style="font-size: 10px; color: rgba(255,255,255,0.85); font-weight: 600;">Content Planner &amp; Reminder</div>
          </td>
        </tr>
      </table>
      <span class="badge">${escapeHtml(badgeText)}</span>
      <h1 style="margin: 0; font-size: 23px; font-weight: 900; letter-spacing: -0.4px;">${escapeHtml(headline)}</h1>
      <p style="margin: 8px 0 0; opacity: 0.92; font-size: 13px;">${escapeHtml(subheadline)}</p>
    </div>
    <div class="content">
      <p style="margin-top: 0; font-size: 15px;">Halo <strong>${escapeHtml(userName)}</strong>,</p>
      <p style="font-size: 14px; color: #475569; line-height: 1.6;">${escapeHtml(introText)}</p>
      <div class="card-agenda">
        <div class="title">${escapeHtml(title)}</div>
        <div style="font-size: 13px; color: #334155; margin-bottom: 6px;"><strong>Waktu Tayang:</strong> ${escapeHtml(formattedDate)}</div>
        <div style="font-size: 13px; color: #334155; margin-bottom: ${category || statusLabel ? '6px' : '12px'};"><strong>Platform:</strong> ${escapeHtml(platform)}</div>
        ${category ? `<div style="font-size: 13px; color: #334155; margin-bottom: ${statusLabel ? '6px' : '12px'};"><strong>Kategori:</strong> ${escapeHtml(category)}</div>` : ''}
        ${statusLabel ? `<div style="font-size: 13px; color: #334155; margin-bottom: 12px;"><strong>Status:</strong> ${escapeHtml(statusLabel)}</div>` : ''}
        <div style="font-size: 11px; font-weight: 700; color: #64748b; text-transform: uppercase; margin-bottom: 4px;">Naskah / Catatan:</div>
        <div style="font-size: 13px; color: #1e293b; background: #ffffff; padding: 12px; border-radius: 8px; border: 1px solid #e2e8f0; white-space: pre-wrap;">${escapeHtml(description)}</div>
      </div>
      <div style="text-align: center;">
        <a href="${calendarUrl}" class="btn">Buka Kalender ContentHub</a>
      </div>
    </div>
    <div class="footer">
      <p style="margin: 0 0 8px;">${footerInfo}</p>
      <p style="margin: 0;">
        Ingin berhenti menerima notifikasi jadwal via email? <a href="${unsubscribeUrl}" class="unsub-link">Klik di sini untuk Unsubscribe</a>.
      </p>
    </div>
  </div>
</body>
</html>`;
}

// Helper: Ambil data profil user minimal untuk pengiriman email jadwal
async function getUserNotificationProfile(userId) {
  const resolvedId = parseInt(userId, 10);
  if (!resolvedId) return null;

  if (db.isPostgres && db.isPostgres()) {
    const resUser = await db.query(
      'SELECT id, name, email, role, COALESCE(email_notifications_enabled, TRUE) AS email_notifications_enabled FROM users WHERE id = $1',
      [resolvedId]
    );
    return resUser.rows[0] || null;
  }

  const store = db.getStore ? db.getStore() : null;
  const u = store?.users?.find((usr) => usr.id === resolvedId);
  if (!u) return null;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    email_notifications_enabled: u.email_notifications_enabled !== false,
  };
}

// Helper: Kirim Email Konfirmasi "Jadwal Konten Berhasil Disimpan"
async function sendScheduleConfirmationEmail({
  userId,
  title,
  description = '',
  platform = 'Instagram',
  category = 'Promosi UMKM',
  scheduledAt,
  status = 'Scheduled',
  isUpdate = false,
}) {
  try {
    const user = await getUserNotificationProfile(userId);
    if (!user || !user.email) {
      return { attempted: false, skippedReason: 'user_not_found' };
    }
    if (user.email_notifications_enabled === false) {
      return { attempted: false, skippedReason: 'user_unsubscribed' };
    }

    const { frontendUrl, backendUrl } = getNotificationUrls();
    const formattedDate = formatScheduleDateTime(scheduledAt);
    const cleanTitle = title || 'Agenda Konten';
    const cleanDesc = description && description.trim() ? description.trim() : 'Tidak ada catatan tambahan.';
    const unsubscribeUrl = `${backendUrl}/api/notifications/unsubscribe?email=${encodeURIComponent(user.email)}&userId=${user.id}`;

    const subject = isUpdate
      ? `Jadwal Diperbarui: ${cleanTitle} (${platform})`
      : `Jadwal Konten Disimpan: ${cleanTitle} (${platform})`;

    const reminderNoteText =
      'Sistem ContentHub juga akan mengirimkan email pengingat 30 menit sebelum dan tepat saat waktu tayang tiba.';

    const textBody = `Halo ${user.name},\n\n${
      isUpdate ? 'Jadwal konten Anda telah diperbarui dan tersimpan.' : 'Jadwal konten Anda berhasil disimpan ke kalender ContentHub.'
    }\n\nJudul: ${cleanTitle}\nWaktu Tayang: ${formattedDate}\nPlatform: ${platform}\nKategori: ${category}\nStatus: ${status}\n\nCatatan:\n${cleanDesc}\n\n${reminderNoteText}\n\nLihat Kalender: ${frontendUrl}/calendar\nBerhenti Berlangganan: ${unsubscribeUrl}\n\nSalam,\nTim ContentHub`;

    const footerInfo =
      '<strong>Pengingat Otomatis Aktif:</strong> Anda juga akan menerima email pengingat <strong>30 menit sebelum</strong> dan <strong>tepat pada waktu tayang</strong>.';

    const htmlBody = buildScheduleEmailHtml({
      badgeText: isUpdate ? 'Jadwal Diperbarui' : 'Jadwal Tersimpan',
      headerBg: 'linear-gradient(135deg, #059669 0%, #0284c7 100%)',
      accentColor: '#059669',
      headline: isUpdate ? 'Perubahan Jadwal Konten Disimpan!' : 'Jadwal Konten Berhasil Disimpan!',
      subheadline: 'Konfirmasi penjadwalan kalender editorial ContentHub',
      introText: isUpdate
        ? 'Agenda konten Anda telah berhasil diperbarui pada kalender ContentHub dengan rincian terbaru di bawah ini:'
        : 'Agenda konten Anda telah berhasil dijadwalkan pada kalender ContentHub. Berikut ringkasan jadwal Anda:',
      userName: user.name,
      title: cleanTitle,
      formattedDate,
      platform,
      category,
      statusLabel: status,
      description: cleanDesc,
      calendarUrl: `${frontendUrl}/calendar`,
      footerInfo,
      unsubscribeUrl,
    });

    const sendRes = await sendEmailNotification(user.email, subject, textBody, 'schedule_confirmation', htmlBody);
    return {
      attempted: true,
      delivered: Boolean(sendRes?.delivered),
      simulated: Boolean(sendRes?.simulated),
      to: user.email,
    };
  } catch (err) {
    console.warn('   ⚠️ Gagal mengirim email konfirmasi penjadwalan:', err.message);
    return { attempted: true, delivered: false, error: err.message };
  }
}

let reminderSweepLockUntil = 0;
const REMINDER_SWEEP_LOCK_MS = 15000;

async function claimReminderTargets(targets, flagColumn) {
  const claimed = [];
  if (db.isPostgres && db.isPostgres()) {
    for (const t of targets) {
      const table = t.source_table === 'schedules' ? 'schedules' : 'content_posts';
      const col = flagColumn === 'pre_reminder_sent' ? 'pre_reminder_sent' : 'notification_sent';
      const resClaim = await db.query(
        `UPDATE ${table}
         SET ${col} = TRUE, updated_at = NOW()
         WHERE id = $1 AND (${col} IS FALSE OR ${col} IS NULL)
         RETURNING id`,
        [t.id]
      );
      if (resClaim.rows.length > 0) {
        claimed.push(t);
      }
    }
    return claimed;
  }

  const store = db.getStore ? db.getStore() : null;
  if (!store) return claimed;
  for (const t of targets) {
    const list = t.source_table === 'schedules' ? (store.schedules || []) : (store.content_posts || []);
    const row = list.find((r) => r.id === t.id);
    if (row && !row[flagColumn]) {
      row[flagColumn] = true;
      claimed.push(t);
    }
  }
  if (claimed.length > 0) db.saveStore();
  return claimed;
}

async function releaseReminderTargets(targets, flagColumn) {
  if (!targets || targets.length === 0) return;
  if (db.isPostgres && db.isPostgres()) {
    for (const t of targets) {
      const table = t.source_table === 'schedules' ? 'schedules' : 'content_posts';
      const col = flagColumn === 'pre_reminder_sent' ? 'pre_reminder_sent' : 'notification_sent';
      await db.query(`UPDATE ${table} SET ${col} = FALSE, updated_at = NOW() WHERE id = $1`, [t.id]).catch(() => {});
    }
    return;
  }

  const store = db.getStore ? db.getStore() : null;
  if (!store) return;
  for (const t of targets) {
    const list = t.source_table === 'schedules' ? (store.schedules || []) : (store.content_posts || []);
    const row = list.find((r) => r.id === t.id);
    if (row) row[flagColumn] = false;
  }
  db.saveStore();
}

async function sendScheduledReminders({ priorityUserId = null } = {}) {
  const startMs = Date.now();
  if (startMs < reminderSweepLockUntil) {
    return { busy: true, scanned: 0, sent_pre_reminders: 0, sent_due_reminders: 0 };
  }
  reminderSweepLockUntil = startMs + REMINDER_SWEEP_LOCK_MS;

  const stats = {
    scanned: 0,
    sent_pre_reminders: 0,
    sent_due_reminders: 0,
    skipped_consent: 0,
    skipped_tier: 0,
    simulated_or_failed: 0,
    deferred: 0,
    notified_items: [],
  };

  let sharedTransporter = null;

  try {
    const now = new Date();
    const rawItems = [];

    if (db.isPostgres && db.isPostgres()) {
      // 1A. Scan schedules untuk Pre-Reminder (H-30 menit: >5m sampai <=35m sebelum jadwal)
      const qSchedPre = `
        SELECT s.id, s.user_id, s.title, s.description, s.platform, s.category, s.start_time,
               'schedules' AS source_table, 'pre_reminder' AS reminder_type,
               u.name AS user_name, u.email AS user_email, u.role AS user_role,
               COALESCE(u.email_notifications_enabled, TRUE) AS email_notifications_enabled
        FROM schedules s
        JOIN users u ON s.user_id = u.id
        WHERE (s.pre_reminder_sent IS FALSE OR s.pre_reminder_sent IS NULL)
          AND (s.notification_sent IS FALSE OR s.notification_sent IS NULL)
          AND s.start_time > NOW() + INTERVAL '5 minutes'
          AND s.start_time <= NOW() + INTERVAL '35 minutes'
        ORDER BY s.start_time ASC;
      `;
      const resSchedPre = await db.query(qSchedPre).catch(() => ({ rows: [] }));
      rawItems.push(...(resSchedPre.rows || []));

      // 1B. Scan schedules untuk Due Reminder (saat waktu tayang tiba, toleransi keterlambatan cron hingga 2 jam)
      const qSchedDue = `
        SELECT s.id, s.user_id, s.title, s.description, s.platform, s.category, s.start_time,
               'schedules' AS source_table, 'due_reminder' AS reminder_type,
               u.name AS user_name, u.email AS user_email, u.role AS user_role,
               COALESCE(u.email_notifications_enabled, TRUE) AS email_notifications_enabled
        FROM schedules s
        JOIN users u ON s.user_id = u.id
        WHERE (s.notification_sent IS FALSE OR s.notification_sent IS NULL)
          AND s.start_time <= NOW()
          AND s.start_time >= NOW() - INTERVAL '2 hours'
        ORDER BY s.start_time ASC;
      `;
      const resSchedDue = await db.query(qSchedDue).catch(() => ({ rows: [] }));
      rawItems.push(...(resSchedDue.rows || []));

      // 2A. Scan content_posts untuk Pre-Reminder (H-30 menit)
      const qPostsPre = `
        SELECT cp.id, cp.user_id, cp.judul AS title, cp.caption AS description, cp.platform, cp.category, cp.scheduled_at AS start_time,
               'content_posts' AS source_table, 'pre_reminder' AS reminder_type,
               u.name AS user_name, u.email AS user_email, u.role AS user_role,
               COALESCE(u.email_notifications_enabled, TRUE) AS email_notifications_enabled
        FROM content_posts cp
        JOIN users u ON cp.user_id = u.id
        WHERE (cp.pre_reminder_sent IS FALSE OR cp.pre_reminder_sent IS NULL)
          AND (cp.notification_sent IS FALSE OR cp.notification_sent IS NULL)
          AND LOWER(COALESCE(cp.status, '')) <> 'cancelled'
          AND cp.scheduled_at > NOW() + INTERVAL '5 minutes'
          AND cp.scheduled_at <= NOW() + INTERVAL '35 minutes'
        ORDER BY cp.scheduled_at ASC;
      `;
      const resPostsPre = await db.query(qPostsPre).catch(() => ({ rows: [] }));
      rawItems.push(...(resPostsPre.rows || []));

      // 2B. Scan content_posts untuk Due Reminder (toleransi 2 jam)
      const qPostsDue = `
        SELECT cp.id, cp.user_id, cp.judul AS title, cp.caption AS description, cp.platform, cp.category, cp.scheduled_at AS start_time,
               'content_posts' AS source_table, 'due_reminder' AS reminder_type,
               u.name AS user_name, u.email AS user_email, u.role AS user_role,
               COALESCE(u.email_notifications_enabled, TRUE) AS email_notifications_enabled
        FROM content_posts cp
        JOIN users u ON cp.user_id = u.id
        WHERE (cp.notification_sent IS FALSE OR cp.notification_sent IS NULL)
          AND LOWER(COALESCE(cp.status, '')) <> 'cancelled'
          AND cp.scheduled_at <= NOW()
          AND cp.scheduled_at >= NOW() - INTERVAL '2 hours'
        ORDER BY cp.scheduled_at ASC;
      `;
      const resPostsDue = await db.query(qPostsDue).catch(() => ({ rows: [] }));
      rawItems.push(...(resPostsDue.rows || []));
    } else {
      const store = db.getStore ? db.getStore() : null;
      if (store) {
        const twoHoursAgoIso = new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString();
        const fiveMinLaterIso = new Date(now.getTime() + 5 * 60 * 1000).toISOString();
        const thirtyFiveMinLaterIso = new Date(now.getTime() + 35 * 60 * 1000).toISOString();
        const nowIso = now.toISOString();

        const collectLocal = (rows, sourceTable) => {
          (rows || []).forEach((r) => {
            const startTime = sourceTable === 'schedules' ? r.start_time : r.scheduled_at;
            if (!startTime) return;
            const u = store.users.find((usr) => usr.id === r.user_id);
            if (!u) return;

            const baseItem = {
              id: r.id,
              user_id: r.user_id,
              title: sourceTable === 'schedules' ? r.title : r.judul,
              description: sourceTable === 'schedules' ? r.description : r.caption,
              platform: r.platform,
              category: r.category,
              start_time: startTime,
              source_table: sourceTable,
              user_name: u.name,
              user_email: u.email,
              user_role: u.role,
              email_notifications_enabled: u.email_notifications_enabled !== false,
            };

            if (!r.pre_reminder_sent && !r.notification_sent && startTime > fiveMinLaterIso && startTime <= thirtyFiveMinLaterIso) {
              rawItems.push({ ...baseItem, reminder_type: 'pre_reminder' });
            }
            if (!r.notification_sent && startTime <= nowIso && startTime >= twoHoursAgoIso) {
              rawItems.push({ ...baseItem, reminder_type: 'due_reminder' });
            }
          });
        };

        collectLocal(store.schedules, 'schedules');
        collectLocal(store.content_posts, 'content_posts');
      }
    }

    if (rawItems.length === 0) return stats;

    // Deduplikasi agenda yang sama antara tabel schedules dan content_posts agar tidak terkirim 2x
    const groupedMap = new Map();
    for (const item of rawItems) {
      const minuteKey = new Date(item.start_time).toISOString().slice(0, 16);
      const dedupKey = `${item.reminder_type}::${item.user_id}::${(item.title || '').trim().toLowerCase()}::${minuteKey}`;
      if (!groupedMap.has(dedupKey)) {
        groupedMap.set(dedupKey, { ...item, targets: [{ source_table: item.source_table, id: item.id }] });
      } else {
        groupedMap.get(dedupKey).targets.push({ source_table: item.source_table, id: item.id });
      }
    }

    const uniqueItems = Array.from(groupedMap.values());
    if (priorityUserId) {
      const prioId = Number(priorityUserId);
      uniqueItems.sort((a, b) => {
        const aMatch = Number(a.user_id) === prioId ? 0 : 1;
        const bMatch = Number(b.user_id) === prioId ? 0 : 1;
        return aMatch - bMatch;
      });
    }

    stats.scanned = uniqueItems.length;
    console.log(`\n🔔 [SCHEDULER] Terdeteksi ${uniqueItems.length} pengingat agenda unik untuk diproses...`);

    const eligibleItems = [];
    for (const item of uniqueItems) {
      if (item.email_notifications_enabled === false) {
        stats.skipped_consent += 1;
        console.log(`   ⏭️  Lewati agenda '${item.title}': User (${item.user_email}) menonaktifkan notifikasi email.`);
        continue;
      }
      eligibleItems.push(item);
    }

    if (eligibleItems.length === 0) return stats;

    const smtpConfig = await resolveSmtpConfig();
    if (smtpConfig) {
      sharedTransporter = createMailTransporter(smtpConfig, { pool: true });
    }

    const { frontendUrl, backendUrl } = getNotificationUrls();
    const sweepDeadline = startMs + (process.env.VERCEL ? 7800 : 25000);
    const CONCURRENCY = 4;

    const dispatchSingleReminder = async (item) => {
      const isPreReminder = item.reminder_type === 'pre_reminder';
      const flagCol = isPreReminder ? 'pre_reminder_sent' : 'notification_sent';
      const claimedTargets = await claimReminderTargets(item.targets, flagCol);
      if (claimedTargets.length === 0) return;

      const scheduleTitle = item.title || 'Agenda Konten';
      const scheduleDesc = item.description && item.description.trim() ? item.description.trim() : 'Tidak ada catatan tambahan.';
      const schedulePlatform = item.platform || 'Instagram';
      const formattedDate = formatScheduleDateTime(item.start_time);
      const unsubscribeUrl = `${backendUrl}/api/notifications/unsubscribe?email=${encodeURIComponent(item.user_email)}&userId=${item.user_id}`;

      const minsRemaining = Math.max(1, Math.round((new Date(item.start_time).getTime() - Date.now()) / 60000));
      const subject = isPreReminder
        ? `Pengingat ${minsRemaining} Menit Lagi: ${scheduleTitle} (${schedulePlatform})`
        : `Waktunya Posting: ${scheduleTitle} (${schedulePlatform})`;

      const textBody = isPreReminder
        ? `Halo ${item.user_name},\n\nPersiapkan konten Anda! Agenda "${scheduleTitle}" akan tayang dalam sekitar ${minsRemaining} menit (${formattedDate}) untuk platform ${schedulePlatform}.\n\nCatatan:\n${scheduleDesc}\n\nBuka Kalender: ${frontendUrl}/calendar\nBerhenti Berlangganan: ${unsubscribeUrl}\n\nSalam,\nTim ContentHub`
        : `Halo ${item.user_name},\n\nWaktunya posting! Agenda konten Anda "${scheduleTitle}" telah memasuki waktu tayang (${formattedDate}) untuk platform ${schedulePlatform}.\n\nCatatan:\n${scheduleDesc}\n\nBuka Kalender: ${frontendUrl}/calendar\nBerhenti Berlangganan: ${unsubscribeUrl}\n\nSalam,\nTim ContentHub`;

      const htmlBody = buildScheduleEmailHtml({
        badgeText: isPreReminder ? `Persiapan H-${minsRemaining} Menit` : 'Waktunya Posting',
        headerBg: isPreReminder
          ? 'linear-gradient(135deg, #d97706 0%, #f59e0b 100%)'
          : 'linear-gradient(135deg, #005da7 0%, #0284c7 100%)',
        accentColor: isPreReminder ? '#d97706' : '#005da7',
        headline: isPreReminder ? `Agenda Tayang ${minsRemaining} Menit Lagi!` : 'Waktunya Posting Konten!',
        subheadline: isPreReminder
          ? 'Pengingat persiapan otomatis sebelum jadwal tayang'
          : 'Pengingat jadwal otomatis real-time ContentHub',
        introText: isPreReminder
          ? `Agenda konten Anda dijadwalkan tayang sekitar ${minsRemaining} menit lagi. Pastikan aset desain Canva dan caption sudah siap dipublikasikan.`
          : 'Agenda konten Anda telah mencapai waktu tayang yang ditentukan. Segera publikasikan konten Anda untuk menjaga konsistensi audiens!',
        userName: item.user_name,
        title: scheduleTitle,
        formattedDate,
        platform: schedulePlatform,
        category: item.category || '',
        description: scheduleDesc,
        calendarUrl: `${frontendUrl}/calendar`,
        footerInfo: `Anda menerima email pengingat otomatis ini untuk jadwal konten akun ContentHub Anda.`,
        unsubscribeUrl,
      });

      try {
        const sendRes = await sendEmailNotification(
          item.user_email,
          subject,
          textBody,
          isPreReminder ? 'pre_reminder' : 'reminder',
          htmlBody,
          { transporter: sharedTransporter, smtpConfig }
        );
        if (!sendRes?.delivered) {
          await releaseReminderTargets(claimedTargets, flagCol);
          stats.simulated_or_failed += 1;
          return;
        }
        if (isPreReminder) stats.sent_pre_reminders += 1;
        else stats.sent_due_reminders += 1;
        stats.notified_items.push({
          id: item.id,
          user_id: item.user_id,
          title: scheduleTitle,
          platform: schedulePlatform,
          reminder_type: item.reminder_type,
          start_time: item.start_time,
        });
        console.log(`   ✅ ${isPreReminder ? 'Pre-reminder' : 'Pengingat'} agenda '${scheduleTitle}' terkirim ke ${item.user_email}`);
      } catch (errSend) {
        await releaseReminderTargets(claimedTargets, flagCol);
        stats.simulated_or_failed += 1;
        console.error(`   ❌ Gagal mengirim email notifikasi ke ${item.user_email}:`, errSend.message);
      }
    };

    for (let i = 0; i < eligibleItems.length; i += CONCURRENCY) {
      if (Date.now() > sweepDeadline) {
        stats.deferred += eligibleItems.length - i;
        break;
      }
      const chunk = eligibleItems.slice(i, i + CONCURRENCY);
      await Promise.allSettled(chunk.map((item) => dispatchSingleReminder(item)));
    }

    return stats;
  } catch (err) {
    console.error('Error in sendScheduledReminders:', err.message);
    return { ...stats, error: err.message };
  } finally {
    if (sharedTransporter && typeof sharedTransporter.close === 'function') {
      try {
        sharedTransporter.close();
      } catch (_) {}
    }
    reminderSweepLockUntil = 0;
  }
}

// Endpoint HTTP Cron untuk Vercel / GitHub Actions / Cron Eksternal (/api/cron/reminders)
app.all('/api/cron/reminders', async (req, res) => {
  try {
    const cronSecret = process.env.CRON_SECRET;
    if (cronSecret) {
      const authHeader = req.headers.authorization || '';
      const providedSecret =
        (authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '') ||
        req.headers['x-cron-secret'] ||
        req.query.secret ||
        '';
      if (providedSecret !== cronSecret) {
        return res.status(401).json({ success: false, message: 'Unauthorized cron trigger.' });
      }
    }

    const result = await sendScheduledReminders();
    res.json({
      success: true,
      message: 'Pemeriksaan pengingat jadwal selesai dijalankan.',
      timestamp: new Date().toISOString(),
      ...result,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal menjalankan cron pengingat.', error: error.message });
  }
});

// Endpoint Real-Time Workspace Heartbeat (/api/notifications/check)
// Memastikan email & popup pengingat langsung terkirim presisi detik saat pengguna membuka Workspace
const lastSweepByUser = new Map();
app.all('/api/notifications/check', async (req, res) => {
  try {
    const rawUserId = req.body?.user_id || req.query?.user_id;
    const force = req.body?.force === true || req.query?.force === 'true';
    const userId = rawUserId ? parseInt(rawUserId, 10) : null;
    const throttleKey = userId || 'global';

    const nowMs = Date.now();
    const lastSweepAt = lastSweepByUser.get(throttleKey) || 0;
    if (!force && nowMs - lastSweepAt < 15000) {
      return res.json({
        success: true,
        throttled: true,
        timestamp: new Date(nowMs).toISOString(),
        due_for_user: [],
      });
    }

    lastSweepByUser.set(throttleKey, nowMs);
    const result = await sendScheduledReminders({ priorityUserId: userId });
    if (result?.busy) {
      lastSweepByUser.delete(throttleKey);
    }
    const dueForUser = userId
      ? (result.notified_items || []).filter((it) => Number(it.user_id) === Number(userId))
      : [];

    res.json({
      success: true,
      throttled: false,
      timestamp: new Date().toISOString(),
      due_for_user: dueForUser,
      ...result,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal memeriksa pengingat aktif.', error: error.message });
  }
});

let cronJobInstance = null;
function initNotificationScheduler() {
  if (cronJobInstance) return;
  console.log('⏰ Mengaktifkan Background Notification Scheduler (node-cron presisi 1 menit)...');

  // Jalankan setiap 1 menit (* * * * *) pada server non-serverless
  cronJobInstance = cron.schedule('* * * * *', async () => {
    try {
      await sendScheduledReminders();
    } catch (err) {
      console.error('❌ Scheduler interval error:', err.message);
    }
  });

  // Eksekusi pemeriksaan perdana saat server baru menyala
  setTimeout(() => {
    sendScheduledReminders().catch((e) => console.warn('Pemeriksaan notifikasi awal:', e.message));
  }, 3000);
}

// ==========================================
// 5. CONTENT POSTS (CALENDAR & KANBAN PLANNER)
// SINKRONISASI API PENUH KE DATABASE POSTGRESQL/NEON
// ==========================================

// Helper normalisasi field relasi template pada response content_posts & schedules
function formatPostWithTemplateAliases(post) {
  if (!post) return post;
  const tplTitle = post.template_title || post.template_name || null;
  const tplUrl = post.canva_url || post.template_url || null;
  return {
    ...post,
    template_id: post.template_id ?? null,
    template_title: tplTitle,
    template_name: tplTitle,
    canva_url: tplUrl,
    template_url: tplUrl,
  };
}

// Helper resolusi & proteksi tier saat menautkan template Canva ke jadwal (Alur 1 & Alur 2)
async function resolveTemplateAttachment({
  template_id = null,
  template_title = null,
  template_name = null,
  canva_url = null,
  template_url = null,
  thumbnail_url = null,
  userId = 1,
}) {
  const parsedTplId = template_id !== null && template_id !== undefined && template_id !== ''
    ? parseInt(template_id, 10)
    : null;
  const rawCanvaUrl = canva_url || template_url || null;
  const rawTitle = template_title || template_name || null;

  if (!parsedTplId && !rawCanvaUrl) {
    return {
      hasTemplate: false,
      template_id: null,
      template_title: null,
      canva_url: null,
      thumbnail_url: thumbnail_url || null,
    };
  }

  let resolvedTplId = !isNaN(parsedTplId) ? parsedTplId : null;
  let resolvedTitle = rawTitle ? String(rawTitle).trim() : null;
  let resolvedCanvaUrl = rawCanvaUrl ? String(rawCanvaUrl).trim() : null;
  let resolvedThumb = thumbnail_url || null;

  if (resolvedTplId) {
    if (db.isPostgres && db.isPostgres()) {
      const tplRes = await db.query(
        'SELECT id, title, access_tier, is_premium, thumbnail_url, canva_url, canva_link FROM content_templates WHERE id = $1 LIMIT 1',
        [resolvedTplId]
      );
      if (tplRes.rows.length === 0) {
        const err = new Error('Template Canva tidak ditemukan di database.');
        err.statusCode = 404;
        throw err;
      }
      const tmpl = tplRes.rows[0];
      const isPremium = (tmpl.access_tier || '').toLowerCase() === 'premium' || Boolean(tmpl.is_premium);
      if (isPremium) {
        const userTier = await getUserSubscriptionTier(userId);
        if (userTier === 'free') {
          const err = new Error('Template ini khusus Paket Pro & Plus. Silakan upgrade untuk menautkannya ke jadwal.');
          err.statusCode = 403;
          err.code = 'FEATURE_LOCKED_PREMIUM_TEMPLATE';
          throw err;
        }
      }
      resolvedTitle = tmpl.title || resolvedTitle;
      resolvedCanvaUrl = tmpl.canva_url || tmpl.canva_link || resolvedCanvaUrl;
      if (!resolvedThumb) resolvedThumb = tmpl.thumbnail_url || null;
    } else {
      const store = db.getStore ? db.getStore() : null;
      const tmpl = store?.content_templates?.find((t) => Number(t.id) === resolvedTplId);
      if (tmpl) {
        resolvedTitle = tmpl.title || resolvedTitle;
        resolvedCanvaUrl = tmpl.canva_url || tmpl.canva_link || resolvedCanvaUrl;
        if (!resolvedThumb) resolvedThumb = tmpl.thumbnail_url || null;
      }
    }
  } else if (resolvedCanvaUrl) {
    const canvaCheck = validateCanvaUrl(resolvedCanvaUrl);
    if (!canvaCheck.valid) {
      const err = new Error(canvaCheck.message);
      err.statusCode = 400;
      throw err;
    }
    resolvedCanvaUrl = canvaCheck.cleanUrl;
  }

  return {
    hasTemplate: Boolean(resolvedTplId || resolvedCanvaUrl),
    template_id: resolvedTplId,
    template_title: resolvedTitle,
    canva_url: resolvedCanvaUrl,
    thumbnail_url: resolvedThumb,
  };
}

// GET /api/posts (Mendukung join users agar admin dapat memantau jadwal konten seluruh pengguna)
app.get('/api/posts', async (req, res) => {
  try {
    const { user_id, stage, status, month, year } = req.query;
    const store = db.getStore ? db.getStore() : null;

    if (store) {
      let posts = [...store.content_posts].map((p) => {
        const u = store.users?.find((usr) => usr.id === p.user_id);
        return formatPostWithTemplateAliases({
          ...p,
          user_name: u ? u.name : 'Pengguna ContentHub',
          user_email: u ? u.email : '',
          user_business_name: u ? u.business_name : 'UMKM Mitra',
          user_avatar: u ? u.avatar_url : null,
        });
      });
      if (user_id) posts = posts.filter((p) => p.user_id === parseInt(user_id, 10));
      if (stage) posts = posts.filter((p) => p.stage === stage);
      if (status) posts = posts.filter((p) => p.status === status);

      posts.sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at));
      return res.json({ success: true, count: posts.length, data: posts });
    }

    let query = `
      SELECT 
        cp.*,
        u.name AS user_name,
        u.email AS user_email,
        u.business_name AS user_business_name,
        u.avatar_url AS user_avatar
      FROM content_posts cp
      LEFT JOIN users u ON cp.user_id = u.id
      WHERE 1=1
    `;
    const params = [];
    const parsedUserId = user_id && user_id !== 'undefined' && user_id !== 'null' && !isNaN(parseInt(user_id, 10)) ? parseInt(user_id, 10) : null;
    if (parsedUserId) {
      params.push(parsedUserId);
      query += ` AND cp.user_id = $${params.length}`;
    }
    if (stage) {
      params.push(stage);
      query += ` AND cp.stage = $${params.length}`;
    }
    if (status) {
      params.push(status);
      query += ` AND cp.status = $${params.length}`;
    }
    query += ` ORDER BY cp.scheduled_at ASC, cp.order_position ASC;`;

    const result = await db.query(query, params);
    const formattedRows = result.rows.map(formatPostWithTemplateAliases);
    res.json({ success: true, count: formattedRows.length, data: formattedRows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal memuat jadwal konten', error: error.message });
  }
});

// GET /api/posts/:id
app.get('/api/posts/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const store = db.getStore ? db.getStore() : null;

    if (store) {
      const post = store.content_posts.find((p) => p.id === parseInt(id, 10));
      if (!post) return res.status(404).json({ success: false, message: 'Konten tidak ditemukan' });
      return res.json({ success: true, data: formatPostWithTemplateAliases(post) });
    }

    const result = await db.query('SELECT * FROM content_posts WHERE id = $1', [id]);
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Konten tidak ditemukan' });
    res.json({ success: true, data: formatPostWithTemplateAliases(result.rows[0]) });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal mengambil detail jadwal', error: error.message });
  }
});

// POST /api/posts (Buat Jadwal / Ide Baru — mendukung tanpa template maupun sekaligus dengan template)
app.post('/api/posts', async (req, res) => {
  try {
    const {
      user_id,
      judul,
      caption = '',
      platform = 'Instagram',
      category = 'Umum',
      color_label = 'bg-blue-100 text-blue-700 border-blue-300',
      scheduled_at = new Date().toISOString(),
      status = 'Draft',
      stage = 'backlog',
      order_position = 0,
      thumbnail_url = null,
      media_url = null,
      template_id = null,
      template_title = null,
      template_name = null,
      canva_url = null,
      template_url = null,
    } = req.body;

    if (!judul || !String(judul).trim()) {
      return res.status(400).json({ success: false, message: 'Judul postingan wajib diisi.' });
    }

    // Resolusi user_id yang valid untuk mencegah error foreign key
    const reqActor = extractUserFromRequest(req);
    const resolvedUserId = await resolveValidUserId(user_id, reqActor);

    // VALIDASI TIER: Batasan kuota kalender Paket Free (Maksimal 3 agenda per minggu)
    const userTier = await getUserSubscriptionTier(resolvedUserId);
    if (userTier === 'free') {
      const weeklyCount = await getWeeklyAgendaCountForUser(resolvedUserId, scheduled_at);
      if (weeklyCount >= 3) {
        return res.status(403).json({
          success: false,
          code: 'FREE_WEEKLY_LIMIT_REACHED',
          message: 'Batas kuota tercapai! Paket Free hanya dapat menjadwalkan maksimal 3 agenda per minggu. Silakan upgrade ke Paket Pro atau Plus untuk menjadwalkan konten tanpa batas.',
          limit: 3,
          current_count: weeklyCount,
        });
      }
    }

    // Resolusi opsional relasi template Canva (Alur 2: create-with-template)
    const tplResolved = await resolveTemplateAttachment({
      template_id,
      template_title,
      template_name,
      canva_url,
      template_url,
      thumbnail_url,
      userId: reqActor.userId || resolvedUserId,
    });

    const normalizedScheduledAt = new Date(scheduled_at).toISOString();
    const store = db.getStore ? db.getStore() : null;
    if (store) {
      const newId = store.content_posts.length ? Math.max(...store.content_posts.map((p) => p.id)) + 1 : 1;
      const newPost = formatPostWithTemplateAliases({
        id: newId,
        user_id: resolvedUserId,
        judul: String(judul).trim(),
        caption: String(caption || '').trim(),
        platform,
        category,
        color_label,
        scheduled_at: normalizedScheduledAt,
        status,
        stage,
        order_position: parseInt(order_position, 10) || 0,
        thumbnail_url: tplResolved.thumbnail_url,
        media_url,
        template_id: tplResolved.template_id,
        template_title: tplResolved.template_title,
        canva_url: tplResolved.canva_url,
        reminder_sent: false,
        notification_sent: false,
        pre_reminder_sent: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
      store.content_posts.push(newPost);
      db.saveStore();

      const emailNotification = await sendScheduleConfirmationEmail({
        userId: resolvedUserId,
        title: newPost.judul,
        description: newPost.caption,
        platform: newPost.platform,
        category: newPost.category,
        scheduledAt: newPost.scheduled_at,
        status: newPost.status,
      });

      return res.status(201).json({
        success: true,
        message: tplResolved.hasTemplate
          ? 'Postingan baru dan tautan template Canva berhasil dijadwalkan.'
          : 'Postingan baru berhasil dijadwalkan.',
        data: newPost,
        email_notification: emailNotification,
      });
    }

    const insertQuery = `
      INSERT INTO content_posts (user_id, judul, caption, platform, category, color_label, scheduled_at, status, stage, order_position, thumbnail_url, media_url, template_id, template_title, canva_url, notification_sent, pre_reminder_sent, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, FALSE, FALSE, NOW(), NOW())
      RETURNING *;
    `;
    const result = await db.query(insertQuery, [
      resolvedUserId,
      String(judul).trim(),
      String(caption || '').trim(),
      platform,
      category,
      color_label,
      normalizedScheduledAt,
      status,
      stage,
      order_position,
      tplResolved.thumbnail_url,
      media_url,
      tplResolved.template_id,
      tplResolved.template_title,
      tplResolved.canva_url,
    ]);

    const createdPost = formatPostWithTemplateAliases(result.rows[0]);
    const emailNotification = await sendScheduleConfirmationEmail({
      userId: createdPost.user_id,
      title: createdPost.judul,
      description: createdPost.caption,
      platform: createdPost.platform,
      category: createdPost.category,
      scheduledAt: createdPost.scheduled_at,
      status: createdPost.status,
    });

    res.status(201).json({
      success: true,
      message: tplResolved.hasTemplate
        ? 'Postingan baru dan tautan template Canva berhasil dijadwalkan.'
        : 'Postingan baru berhasil dijadwalkan.',
      data: createdPost,
      email_notification: emailNotification,
    });
  } catch (error) {
    console.error('Create post error:', error);
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({
      success: false,
      code: error.code || undefined,
      message: error.statusCode ? error.message : 'Gagal membuat jadwal konten.',
      error: error.message,
    });
  }
});

// PUT /api/posts/:id (Edit Jadwal Konten)
app.put('/api/posts/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      judul,
      caption,
      platform,
      category,
      color_label,
      scheduled_at,
      status,
      stage,
      thumbnail_url,
      media_url,
      template_id,
      template_title,
      template_name,
      canva_url,
      template_url,
    } = req.body;

    const reqActor = extractUserFromRequest(req);
    const hasTemplatePatch =
      template_id !== undefined ||
      template_title !== undefined ||
      template_name !== undefined ||
      canva_url !== undefined ||
      template_url !== undefined;

    const store = db.getStore ? db.getStore() : null;
    if (store) {
      const pIndex = store.content_posts.findIndex((p) => p.id === parseInt(id, 10));
      if (pIndex === -1) return res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan' });

      const prev = store.content_posts[pIndex];
      const tplResolved = hasTemplatePatch
        ? await resolveTemplateAttachment({
            template_id,
            template_title,
            template_name,
            canva_url,
            template_url,
            thumbnail_url,
            userId: reqActor.userId || prev.user_id,
          })
        : null;

      const nextScheduledIso = scheduled_at ? new Date(scheduled_at).toISOString() : prev.scheduled_at;
      const timeChanged = Boolean(scheduled_at && new Date(prev.scheduled_at).getTime() !== new Date(nextScheduledIso).getTime());
      const becameScheduled = (status === 'Scheduled' && prev.status !== 'Scheduled') || (stage === 'scheduled' && prev.stage !== 'scheduled');

      if (judul) prev.judul = judul.trim();
      if (caption !== undefined) prev.caption = caption;
      if (platform) prev.platform = platform;
      if (category) prev.category = category;
      if (color_label) prev.color_label = color_label;
      if (scheduled_at) prev.scheduled_at = nextScheduledIso;
      if (status) prev.status = status;
      if (stage) prev.stage = stage;
      if (thumbnail_url !== undefined) prev.thumbnail_url = thumbnail_url;
      if (media_url !== undefined) prev.media_url = media_url;
      if (tplResolved) {
        prev.template_id = tplResolved.template_id;
        prev.template_title = tplResolved.template_title;
        prev.canva_url = tplResolved.canva_url;
        if (tplResolved.thumbnail_url && !prev.thumbnail_url) {
          prev.thumbnail_url = tplResolved.thumbnail_url;
        }
      }
      if (timeChanged) {
        prev.notification_sent = false;
        prev.pre_reminder_sent = false;
      }
      prev.updated_at = new Date().toISOString();
      db.saveStore();

      let emailNotification = null;
      if (timeChanged || becameScheduled) {
        emailNotification = await sendScheduleConfirmationEmail({
          userId: prev.user_id,
          title: prev.judul,
          description: prev.caption,
          platform: prev.platform,
          category: prev.category,
          scheduledAt: prev.scheduled_at,
          status: prev.status,
          isUpdate: true,
        });
      }

      return res.json({
        success: true,
        message: 'Jadwal konten berhasil diperbarui.',
        data: formatPostWithTemplateAliases(prev),
        email_notification: emailNotification,
      });
    }

    const existingRes = await db.query('SELECT * FROM content_posts WHERE id = $1', [id]);
    if (existingRes.rows.length === 0) return res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan.' });
    const prevPost = existingRes.rows[0];

    const tplResolved = hasTemplatePatch
      ? await resolveTemplateAttachment({
          template_id,
          template_title,
          template_name,
          canva_url,
          template_url,
          thumbnail_url,
          userId: reqActor.userId || prevPost.user_id,
        })
      : null;

    const nextScheduledIso = scheduled_at ? new Date(scheduled_at).toISOString() : null;
    const timeChanged = Boolean(
      nextScheduledIso && new Date(prevPost.scheduled_at).getTime() !== new Date(nextScheduledIso).getTime()
    );
    const becameScheduled = (status === 'Scheduled' && prevPost.status !== 'Scheduled') || (stage === 'scheduled' && prevPost.stage !== 'scheduled');

    const query = `
      UPDATE content_posts
      SET judul = COALESCE($1, judul),
          caption = COALESCE($2, caption),
          platform = COALESCE($3, platform),
          category = COALESCE($4, category),
          color_label = COALESCE($5, color_label),
          scheduled_at = COALESCE($6, scheduled_at),
          status = COALESCE($7, status),
          stage = COALESCE($8, stage),
          thumbnail_url = COALESCE($9, thumbnail_url),
          media_url = COALESCE($10, media_url),
          template_id = CASE WHEN $11::boolean THEN $12::integer ELSE template_id END,
          template_title = CASE WHEN $11::boolean THEN $13::varchar ELSE template_title END,
          canva_url = CASE WHEN $11::boolean THEN $14::text ELSE canva_url END,
          notification_sent = CASE WHEN $15::boolean THEN FALSE ELSE notification_sent END,
          pre_reminder_sent = CASE WHEN $15::boolean THEN FALSE ELSE pre_reminder_sent END,
          updated_at = NOW()
      WHERE id = $16
      RETURNING *;
    `;
    const result = await db.query(query, [
      judul,
      caption,
      platform,
      category,
      color_label,
      nextScheduledIso,
      status,
      stage,
      tplResolved?.thumbnail_url ?? thumbnail_url ?? null,
      media_url ?? null,
      Boolean(tplResolved),
      tplResolved ? tplResolved.template_id : null,
      tplResolved ? tplResolved.template_title : null,
      tplResolved ? tplResolved.canva_url : null,
      timeChanged,
      id,
    ]);

    const updatedPost = formatPostWithTemplateAliases(result.rows[0]);
    let emailNotification = null;
    if (timeChanged || becameScheduled) {
      emailNotification = await sendScheduleConfirmationEmail({
        userId: updatedPost.user_id,
        title: updatedPost.judul,
        description: updatedPost.caption,
        platform: updatedPost.platform,
        category: updatedPost.category,
        scheduledAt: updatedPost.scheduled_at,
        status: updatedPost.status,
        isUpdate: true,
      });
    }

    res.json({
      success: true,
      message: 'Jadwal konten berhasil diperbarui.',
      data: updatedPost,
      email_notification: emailNotification,
    });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({
      success: false,
      code: error.code || undefined,
      message: error.statusCode ? error.message : 'Gagal memperbarui jadwal konten.',
      error: error.message,
    });
  }
});

// PATCH /api/posts/:id/template & PATCH /api/posts/:id (Alur 1: Tautkan template Canva ke jadwal yang sudah ada tanpa ubah judul/platform/waktu)
async function handleAttachPostTemplate(req, res) {
  try {
    const { id } = req.params;
    const {
      template_id = null,
      template_title = null,
      template_name = null,
      canva_url = null,
      template_url = null,
      thumbnail_url = null,
    } = req.body;

    const reqActor = extractUserFromRequest(req);
    const store = db.getStore ? db.getStore() : null;

    if (store) {
      const pIndex = store.content_posts.findIndex((p) => p.id === parseInt(id, 10));
      if (pIndex === -1) return res.status(404).json({ success: false, message: 'Jadwal agenda tidak ditemukan.' });

      const prev = store.content_posts[pIndex];
      const tplResolved = await resolveTemplateAttachment({
        template_id,
        template_title,
        template_name,
        canva_url,
        template_url,
        thumbnail_url,
        userId: reqActor.userId || prev.user_id,
      });
      if (!tplResolved.hasTemplate) {
        return res.status(400).json({ success: false, message: 'Data template_id atau canva_url wajib disertakan.' });
      }

      prev.template_id = tplResolved.template_id;
      prev.template_title = tplResolved.template_title;
      prev.canva_url = tplResolved.canva_url;
      if (tplResolved.thumbnail_url) {
        prev.thumbnail_url = tplResolved.thumbnail_url;
      }
      prev.updated_at = new Date().toISOString();
      db.saveStore();

      return res.json({
        success: true,
        message: 'Template Canva berhasil ditautkan ke jadwal.',
        data: formatPostWithTemplateAliases(prev),
      });
    }

    const existingRes = await db.query('SELECT * FROM content_posts WHERE id = $1', [id]);
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Jadwal agenda tidak ditemukan.' });
    }
    const prevPost = existingRes.rows[0];

    const tplResolved = await resolveTemplateAttachment({
      template_id,
      template_title,
      template_name,
      canva_url,
      template_url,
      thumbnail_url,
      userId: reqActor.userId || prevPost.user_id,
    });
    if (!tplResolved.hasTemplate) {
      return res.status(400).json({ success: false, message: 'Data template_id atau canva_url wajib disertakan.' });
    }

    const result = await db.query(
      `UPDATE content_posts
       SET template_id = $1,
           template_title = $2,
           canva_url = $3,
           thumbnail_url = COALESCE($4, thumbnail_url),
           updated_at = NOW()
       WHERE id = $5
       RETURNING *;`,
      [
        tplResolved.template_id,
        tplResolved.template_title,
        tplResolved.canva_url,
        tplResolved.thumbnail_url,
        id,
      ]
    );

    res.json({
      success: true,
      message: 'Template Canva berhasil ditautkan ke jadwal.',
      data: formatPostWithTemplateAliases(result.rows[0]),
    });
  } catch (error) {
    console.error('Attach post template error:', error);
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({
      success: false,
      code: error.code || undefined,
      message: error.statusCode ? error.message : 'Gagal menautkan template ke jadwal.',
      error: error.message,
    });
  }
}

app.patch('/api/posts/:id/template', handleAttachPostTemplate);
app.patch('/api/posts/:id', handleAttachPostTemplate);

// PATCH /api/posts/:id/stage (UPDATE STAGE KANBAN DRAG & DROP - TERSIMPAN PERMANEN)
app.patch('/api/posts/:id/stage', async (req, res) => {
  try {
    const { id } = req.params;
    const postId = parseInt(id, 10);
    if (!Number.isInteger(postId) || postId <= 0) {
      return res.status(400).json({ success: false, message: 'ID post tidak valid' });
    }
    const { stage, order_position } = req.body;

    const validStages = ['backlog', 'design', 'ready', 'scheduled'];
    if (!stage || !validStages.includes(stage)) {
      return res.status(400).json({ success: false, message: `Tahap tidak valid. Pilih dari: ${validStages.join(', ')}` });
    }

    // VALIDASI TIER: Drag & Drop Planner dikunci total untuk Paket Free
    let postUserId = 1;
    if (db.isPostgres && db.isPostgres()) {
      const pCheck = await db.query('SELECT user_id FROM content_posts WHERE id = $1', [postId]);
      if (pCheck.rows.length > 0) postUserId = pCheck.rows[0].user_id;
    } else {
      const store = db.getStore ? db.getStore() : null;
      const p = store?.content_posts?.find((x) => x.id === postId);
      if (p) postUserId = p.user_id;
    }
    const tier = await getUserSubscriptionTier(postUserId);
    if (tier === 'free') {
      return res.status(403).json({
        success: false,
        code: 'FEATURE_LOCKED_DRAG_DROP',
        message: 'Fitur Drag & Drop Planner terkunci pada Paket Free. Silakan upgrade ke Paket Pro atau Plus untuk membuka akses penuh.',
      });
    }

    const store = db.getStore ? db.getStore() : null;
    if (store) {
      const pIndex = store.content_posts.findIndex((p) => p.id === parseInt(id, 10));
      if (pIndex === -1) return res.status(404).json({ success: false, message: 'Post tidak ditemukan' });

      store.content_posts[pIndex].stage = stage;
      if (order_position !== undefined) store.content_posts[pIndex].order_position = parseInt(order_position, 10);
      store.content_posts[pIndex].updated_at = new Date().toISOString();
      db.saveStore();

      return res.json({
        success: true,
        message: `Posisi kartu berhasil dipindahkan ke tahapan '${stage}' dan tersimpan permanen di database.`,
        data: store.content_posts[pIndex],
      });
    }

    const posVal =
      order_position !== undefined && order_position !== null && !isNaN(parseInt(order_position, 10))
        ? parseInt(order_position, 10)
        : null;

    const query = `
      UPDATE content_posts 
      SET stage = $1::varchar, 
          status = CASE WHEN $1::text = 'scheduled' THEN 'Scheduled' ELSE status END,
          order_position = COALESCE($2::integer, order_position),
          updated_at = NOW()
      WHERE id = $3::integer
      RETURNING *;
    `;
    const result = await db.query(query, [stage, posVal, postId]);
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Post tidak ditemukan' });

    const movedPost = result.rows[0];
    let emailNotification = null;
    if (stage === 'scheduled') {
      emailNotification = await sendScheduleConfirmationEmail({
        userId: movedPost.user_id,
        title: movedPost.judul,
        description: movedPost.caption,
        platform: movedPost.platform,
        category: movedPost.category,
        scheduledAt: movedPost.scheduled_at,
        status: movedPost.status,
        isUpdate: true,
      });
    }

    res.json({
      success: true,
      message: `Posisi kartu berhasil dipindahkan ke tahapan '${stage}' dan tersimpan permanen di database.`,
      data: formatPostWithTemplateAliases(movedPost),
      email_notification: emailNotification,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal memindahkan kartu planner', error: error.message });
  }
});

// DELETE /api/posts/:id (Hapus Postingan)
app.delete('/api/posts/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const store = db.getStore ? db.getStore() : null;

    if (store) {
      const pIndex = store.content_posts.findIndex((p) => p.id === parseInt(id, 10));
      if (pIndex === -1) return res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan' });
      const deleted = store.content_posts.splice(pIndex, 1)[0];
      db.saveStore();
      return res.json({ success: true, message: `Jadwal '${deleted.judul}' berhasil dihapus.` });
    }

    const result = await db.query('DELETE FROM content_posts WHERE id = $1 RETURNING id, judul', [id]);
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan' });
    res.json({ success: true, message: `Jadwal '${result.rows[0].judul}' berhasil dihapus.` });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal menghapus jadwal', error: error.message });
  }
});

// ==========================================
// 5B. SCHEDULES API (TABEL SCHEDULES NEON)
// Sinkronisasi jadwal, validasi tier, dan notification tracking
// ==========================================

// GET /api/schedules
app.get('/api/schedules', async (req, res) => {
  try {
    const { user_id } = req.query;
    let query = 'SELECT * FROM schedules';
    const params = [];
    if (user_id) {
      query += ' WHERE user_id = $1';
      params.push(parseInt(user_id, 10));
    }
    query += ' ORDER BY start_time ASC';

    if (db.isPostgres && db.isPostgres()) {
      const result = await db.query(query, params);
      return res.json({ success: true, count: result.rows.length, data: result.rows.map(formatPostWithTemplateAliases) });
    }

    const store = db.getStore ? db.getStore() : null;
    let scheds = store?.schedules || [];
    if (user_id) {
      scheds = scheds.filter((s) => s.user_id === parseInt(user_id, 10));
    }
    res.json({ success: true, count: scheds.length, data: scheds.map(formatPostWithTemplateAliases) });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal memuat jadwal', error: error.message });
  }
});

// GET /api/schedules/:id
app.get('/api/schedules/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (db.isPostgres && db.isPostgres()) {
      const result = await db.query('SELECT * FROM schedules WHERE id = $1', [id]);
      if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan' });
      return res.json({ success: true, data: formatPostWithTemplateAliases(result.rows[0]) });
    }
    const store = db.getStore ? db.getStore() : null;
    const item = (store?.schedules || []).find((s) => s.id === parseInt(id, 10));
    if (!item) return res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan' });
    res.json({ success: true, data: formatPostWithTemplateAliases(item) });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal mengambil detail jadwal', error: error.message });
  }
});

// POST /api/schedules
app.post('/api/schedules', async (req, res) => {
  try {
    const {
      user_id,
      title,
      description = '',
      platform = 'Instagram',
      category = 'Promosi',
      start_time = new Date().toISOString(),
      end_time = null,
      kanban_column = 'backlog',
      color_label = 'bg-blue-50 text-blue-700 border-blue-200',
      template_id = null,
      template_title = null,
      template_name = null,
      canva_url = null,
      template_url = null,
      thumbnail_url = null,
    } = req.body;

    if (!title) {
      return res.status(400).json({ success: false, message: 'Judul agenda wajib diisi.' });
    }

    const reqActor = extractUserFromRequest(req);
    const resolvedUserId = await resolveValidUserId(user_id, reqActor);

    // VALIDASI TIER: Jika Paket Free, batasi maksimal 3 agenda per minggu
    const tier = await getUserSubscriptionTier(resolvedUserId);
    if (tier === 'free') {
      const weeklyCount = await getWeeklyAgendaCountForUser(resolvedUserId, start_time);
      if (weeklyCount >= 3) {
        return res.status(403).json({
          success: false,
          code: 'FREE_WEEKLY_LIMIT_REACHED',
          message: 'Batas kuota tercapai! Paket Free hanya dapat menjadwalkan maksimal 3 agenda per minggu. Silakan upgrade ke Paket Pro atau Plus untuk menjadwalkan konten tanpa batas.',
          limit: 3,
          current_count: weeklyCount,
        });
      }
    }

    const tplResolved = await resolveTemplateAttachment({
      template_id,
      template_title,
      template_name,
      canva_url,
      template_url,
      thumbnail_url,
      userId: reqActor.userId || resolvedUserId,
    });

    const startIso = new Date(start_time).toISOString();
    const endIso = end_time ? new Date(end_time).toISOString() : null;

    if (db.isPostgres && db.isPostgres()) {
      const insertQuery = `
        INSERT INTO schedules (user_id, title, description, platform, category, start_time, end_time, kanban_column, color_label, template_id, template_title, canva_url, notification_sent, pre_reminder_sent, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, FALSE, FALSE, NOW(), NOW())
        RETURNING *;
      `;
      const result = await db.query(insertQuery, [
        resolvedUserId,
        title.trim(),
        description.trim(),
        platform,
        category,
        startIso,
        endIso,
        kanban_column,
        color_label,
        tplResolved.template_id,
        tplResolved.template_title,
        tplResolved.canva_url,
      ]);

      // Mirror ke content_posts agar kalender dan drag-drop kanban tetap konsisten
      try {
        await db.query(`
          INSERT INTO content_posts (user_id, judul, caption, platform, category, color_label, scheduled_at, status, stage, order_position, thumbnail_url, template_id, template_title, canva_url, notification_sent, pre_reminder_sent, created_at, updated_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7, 'Scheduled', $8, 0, $9, $10, $11, $12, FALSE, FALSE, NOW(), NOW())
        `, [
          resolvedUserId,
          title.trim(),
          description.trim(),
          platform,
          category,
          color_label,
          startIso,
          kanban_column,
          tplResolved.thumbnail_url,
          tplResolved.template_id,
          tplResolved.template_title,
          tplResolved.canva_url,
        ]);
      } catch (e) {
        console.warn('Sync to content_posts warning:', e.message);
      }

      const createdSched = formatPostWithTemplateAliases(result.rows[0]);
      const emailNotification = await sendScheduleConfirmationEmail({
        userId: createdSched.user_id,
        title: createdSched.title,
        description: createdSched.description,
        platform: createdSched.platform,
        category: createdSched.category,
        scheduledAt: createdSched.start_time,
        status: 'Scheduled',
      });

      return res.status(201).json({
        success: true,
        message: 'Agenda baru berhasil dijadwalkan.',
        data: createdSched,
        email_notification: emailNotification,
      });
    }

    // Local fallback store
    const store = db.getStore ? db.getStore() : null;
    if (store) {
      if (!store.schedules) store.schedules = [];
      const newId = store.schedules.length ? Math.max(...store.schedules.map((s) => s.id)) + 1 : 1;
      const newSched = formatPostWithTemplateAliases({
        id: newId,
        user_id: resolvedUserId,
        title: title.trim(),
        description: description.trim(),
        platform,
        category,
        start_time: startIso,
        end_time: endIso,
        kanban_column,
        color_label,
        template_id: tplResolved.template_id,
        template_title: tplResolved.template_title,
        canva_url: tplResolved.canva_url,
        notification_sent: false,
        pre_reminder_sent: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
      store.schedules.push(newSched);
      db.saveStore();

      const emailNotification = await sendScheduleConfirmationEmail({
        userId: newSched.user_id,
        title: newSched.title,
        description: newSched.description,
        platform: newSched.platform,
        category: newSched.category,
        scheduledAt: newSched.start_time,
        status: 'Scheduled',
      });

      return res.status(201).json({
        success: true,
        message: 'Agenda baru berhasil dijadwalkan.',
        data: newSched,
        email_notification: emailNotification,
      });
    }
  } catch (error) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({
      success: false,
      code: error.code || undefined,
      message: error.statusCode ? error.message : 'Gagal membuat agenda jadwal',
      error: error.message,
    });
  }
});

// PUT /api/schedules/:id
app.put('/api/schedules/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, platform, category, start_time, end_time, kanban_column, color_label } = req.body;

    if (db.isPostgres && db.isPostgres()) {
      const existingRes = await db.query('SELECT * FROM schedules WHERE id = $1', [id]);
      if (existingRes.rows.length === 0) return res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan' });
      const prevSched = existingRes.rows[0];
      const nextStartIso = start_time ? new Date(start_time).toISOString() : null;
      const timeChanged = Boolean(nextStartIso && new Date(prevSched.start_time).getTime() !== new Date(nextStartIso).getTime());

      const updateQuery = `
        UPDATE schedules
        SET title = COALESCE($1, title),
            description = COALESCE($2, description),
            platform = COALESCE($3, platform),
            category = COALESCE($4, category),
            start_time = COALESCE($5, start_time),
            end_time = COALESCE($6, end_time),
            kanban_column = COALESCE($7, kanban_column),
            color_label = COALESCE($8, color_label),
            notification_sent = CASE WHEN $9::boolean THEN FALSE ELSE notification_sent END,
            pre_reminder_sent = CASE WHEN $9::boolean THEN FALSE ELSE pre_reminder_sent END,
            updated_at = NOW()
        WHERE id = $10
        RETURNING *;
      `;
      const result = await db.query(updateQuery, [
        title ? title.trim() : null,
        description !== undefined ? description.trim() : null,
        platform,
        category,
        nextStartIso,
        end_time ? new Date(end_time).toISOString() : null,
        kanban_column,
        color_label,
        timeChanged,
        id,
      ]);
      const updatedSched = result.rows[0];
      let emailNotification = null;
      if (timeChanged) {
        emailNotification = await sendScheduleConfirmationEmail({
          userId: updatedSched.user_id,
          title: updatedSched.title,
          description: updatedSched.description,
          platform: updatedSched.platform,
          category: updatedSched.category,
          scheduledAt: updatedSched.start_time,
          status: 'Scheduled',
          isUpdate: true,
        });
      }
      return res.json({
        success: true,
        message: 'Jadwal berhasil diperbarui.',
        data: updatedSched,
        email_notification: emailNotification,
      });
    }

    const store = db.getStore ? db.getStore() : null;
    if (store && store.schedules) {
      const idx = store.schedules.findIndex((s) => s.id === parseInt(id, 10));
      if (idx === -1) return res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan' });
      const prev = store.schedules[idx];
      const nextStartIso = start_time ? new Date(start_time).toISOString() : prev.start_time;
      const timeChanged = Boolean(start_time && new Date(prev.start_time).getTime() !== new Date(nextStartIso).getTime());

      if (title) prev.title = title.trim();
      if (description !== undefined) prev.description = description.trim();
      if (platform) prev.platform = platform;
      if (category) prev.category = category;
      if (start_time) prev.start_time = nextStartIso;
      if (end_time !== undefined) prev.end_time = end_time ? new Date(end_time).toISOString() : null;
      if (kanban_column) prev.kanban_column = kanban_column;
      if (color_label) prev.color_label = color_label;
      if (timeChanged) {
        prev.notification_sent = false;
        prev.pre_reminder_sent = false;
      }
      prev.updated_at = new Date().toISOString();
      db.saveStore();

      let emailNotification = null;
      if (timeChanged) {
        emailNotification = await sendScheduleConfirmationEmail({
          userId: prev.user_id,
          title: prev.title,
          description: prev.description,
          platform: prev.platform,
          category: prev.category,
          scheduledAt: prev.start_time,
          status: 'Scheduled',
          isUpdate: true,
        });
      }

      return res.json({
        success: true,
        message: 'Jadwal berhasil diperbarui.',
        data: prev,
        email_notification: emailNotification,
      });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal memperbarui jadwal', error: error.message });
  }
});

// PATCH /api/schedules/:id
app.patch('/api/schedules/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { kanban_column, start_time } = req.body;

    // Cek tier user jika memindahkan kolom kanban
    if (kanban_column) {
      let schedUserId = 1;
      if (db.isPostgres && db.isPostgres()) {
        const sCheck = await db.query('SELECT user_id FROM schedules WHERE id = $1', [id]);
        if (sCheck.rows.length > 0) schedUserId = sCheck.rows[0].user_id;
      }
      const tier = await getUserSubscriptionTier(schedUserId);
      if (tier === 'free') {
        return res.status(403).json({
          success: false,
          code: 'FEATURE_LOCKED_DRAG_DROP',
          message: 'Fitur Drag & Drop Planner terkunci pada Paket Free. Silakan upgrade ke Paket Pro atau Plus untuk membuka akses penuh.',
        });
      }
    }

    if (db.isPostgres && db.isPostgres()) {
      const result = await db.query(
        `UPDATE schedules 
         SET kanban_column = COALESCE($1, kanban_column),
             start_time = COALESCE($2, start_time),
             updated_at = NOW()
         WHERE id = $3
         RETURNING *;`,
        [kanban_column || null, start_time ? new Date(start_time).toISOString() : null, id]
      );
      if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan' });
      return res.json({ success: true, message: 'Jadwal berhasil diperbarui.', data: result.rows[0] });
    }

    const store = db.getStore ? db.getStore() : null;
    if (store && store.schedules) {
      const idx = store.schedules.findIndex((s) => s.id === parseInt(id, 10));
      if (idx === -1) return res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan' });
      if (kanban_column) store.schedules[idx].kanban_column = kanban_column;
      if (start_time) store.schedules[idx].start_time = new Date(start_time).toISOString();
      store.schedules[idx].updated_at = new Date().toISOString();
      db.saveStore();
      return res.json({ success: true, message: 'Jadwal berhasil diperbarui.', data: store.schedules[idx] });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal memperbarui jadwal', error: error.message });
  }
});

// PATCH /api/schedules/:id/template (Sinkron penautan template pada tabel schedules)
app.patch('/api/schedules/:id/template', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      template_id = null,
      template_title = null,
      template_name = null,
      canva_url = null,
      template_url = null,
    } = req.body;
    const reqActor = extractUserFromRequest(req);

    if (db.isPostgres && db.isPostgres()) {
      const existing = await db.query('SELECT * FROM schedules WHERE id = $1', [id]);
      if (existing.rows.length === 0) return res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan' });

      const tplResolved = await resolveTemplateAttachment({
        template_id,
        template_title,
        template_name,
        canva_url,
        template_url,
        userId: reqActor.userId || existing.rows[0].user_id,
      });
      if (!tplResolved.hasTemplate) {
        return res.status(400).json({ success: false, message: 'Data template_id atau canva_url wajib diisi.' });
      }

      const result = await db.query(
        `UPDATE schedules
         SET template_id = $1, template_title = $2, canva_url = $3, updated_at = NOW()
         WHERE id = $4
         RETURNING *;`,
        [tplResolved.template_id, tplResolved.template_title, tplResolved.canva_url, id]
      );
      return res.json({ success: true, message: 'Template berhasil ditautkan ke jadwal.', data: formatPostWithTemplateAliases(result.rows[0]) });
    }

    const store = db.getStore ? db.getStore() : null;
    if (store && store.schedules) {
      const idx = store.schedules.findIndex((s) => s.id === parseInt(id, 10));
      if (idx === -1) return res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan' });
      const tplResolved = await resolveTemplateAttachment({
        template_id,
        template_title,
        template_name,
        canva_url,
        template_url,
        userId: reqActor.userId || store.schedules[idx].user_id,
      });
      if (!tplResolved.hasTemplate) {
        return res.status(400).json({ success: false, message: 'Data template_id atau canva_url wajib diisi.' });
      }
      store.schedules[idx].template_id = tplResolved.template_id;
      store.schedules[idx].template_title = tplResolved.template_title;
      store.schedules[idx].canva_url = tplResolved.canva_url;
      store.schedules[idx].updated_at = new Date().toISOString();
      db.saveStore();
      return res.json({ success: true, message: 'Template berhasil ditautkan ke jadwal.', data: formatPostWithTemplateAliases(store.schedules[idx]) });
    }
    return res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan' });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({
      success: false,
      code: error.code || undefined,
      message: error.statusCode ? error.message : 'Gagal menautkan template ke jadwal',
      error: error.message,
    });
  }
});

// DELETE /api/schedules/:id
app.delete('/api/schedules/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (db.isPostgres && db.isPostgres()) {
      const result = await db.query('DELETE FROM schedules WHERE id = $1 RETURNING id, title', [id]);
      if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan' });
      return res.json({ success: true, message: `Jadwal '${result.rows[0].title}' berhasil dihapus.` });
    }
    const store = db.getStore ? db.getStore() : null;
    if (store && store.schedules) {
      const idx = store.schedules.findIndex((s) => s.id === parseInt(id, 10));
      if (idx === -1) return res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan' });
      const del = store.schedules.splice(idx, 1)[0];
      db.saveStore();
      return res.json({ success: true, message: `Jadwal '${del.title}' berhasil dihapus.` });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal menghapus jadwal', error: error.message });
  }
});

// ==========================================
// 6. KONTEN UNIVERSAL & HALAMAN STATIS
// Syarat & Ketentuan, Kebijakan & Privasi, Kerja Sama (Canva), Blog, About
// ==========================================

// Helper universal CRUD generator
function registerUniversalContentRoutes(endpointPath, tableName, entityName) {
  // GET ALL
  app.get(`/api/content/${endpointPath}`, async (req, res) => {
    try {
      const store = db.getStore ? db.getStore() : null;
      if (store && store[tableName]) {
        return res.json({ success: true, count: store[tableName].length, data: store[tableName] });
      }
      const result = await db.query(`SELECT * FROM ${tableName} ORDER BY id ASC`);
      res.json({ success: true, count: result.rows.length, data: result.rows });
    } catch (error) {
      res.status(500).json({ success: false, message: `Gagal memuat ${entityName}`, error: error.message });
    }
  });

  // GET ONE BY SLUG OR ID
  app.get(`/api/content/${endpointPath}/:slugOrId`, async (req, res) => {
    try {
      const { slugOrId } = req.params;
      const isNum = /^\d+$/.test(slugOrId);
      const store = db.getStore ? db.getStore() : null;

      if (store && store[tableName]) {
        const item = store[tableName].find((x) => (isNum && x.id === parseInt(slugOrId, 10)) || x.slug === slugOrId);
        if (!item) return res.status(404).json({ success: false, message: `${entityName} tidak ditemukan` });
        return res.json({ success: true, data: item });
      }

      const query = `SELECT * FROM ${tableName} WHERE ${isNum ? 'id = $1 OR slug = $1' : 'slug = $1'}`;
      const result = await db.query(query, [slugOrId]);
      if (result.rows.length === 0) return res.status(404).json({ success: false, message: `${entityName} tidak ditemukan` });
      res.json({ success: true, data: result.rows[0] });
    } catch (error) {
      res.status(500).json({ success: false, message: `Gagal memuat detail ${entityName}`, error: error.message });
    }
  });

  // POST (CREATE)
  app.post(`/api/content/${endpointPath}`, async (req, res) => {
    try {
      const { title, slug, description, image_url, author = 'ContentHub Team', category = 'Umum' } = req.body;
      if (!title || !description) {
        return res.status(400).json({ success: false, message: 'Judul dan konten wajib diisi.' });
      }

      const generatedSlug = slug ? slug.trim().toLowerCase().replace(/\s+/g, '-') : title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const store = db.getStore ? db.getStore() : null;

      if (store && store[tableName]) {
        const newId = store[tableName].length ? Math.max(...store[tableName].map((x) => x.id)) + 1 : 1;
        const newObj = {
          id: newId,
          title: title.trim(),
          slug: generatedSlug,
          description,
          image_url: image_url || null,
          author,
          category,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        store[tableName].push(newObj);
        if (tableName === 'articles') {
          store.article_logs = store.article_logs || [];
          store.article_logs.unshift({
            id: store.article_logs.length + 1,
            article_id: newObj.id,
            article_title: newObj.title,
            admin_name: author || 'Admin ContentHub',
            action: 'CREATE',
            created_at: new Date().toISOString()
          });
        }
        db.saveStore();
        return res.status(201).json({ success: true, message: `${entityName} berhasil ditambahkan.`, data: newObj });
      }

      const query = `
        INSERT INTO ${tableName} (title, slug, description, image_url, author, category, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
        RETURNING *;
      `;
      const result = await db.query(query, [title.trim(), generatedSlug, description, image_url, author, category]);
      if (tableName === 'articles' && result.rows[0]) {
        db.query(
          'INSERT INTO article_logs (article_id, article_title, admin_name, action) VALUES ($1, $2, $3, $4)',
          [result.rows[0].id, result.rows[0].title, author || 'Admin ContentHub', 'CREATE']
        ).catch((e) => console.warn('Gagal mencatat log create artikel:', e.message));
      }
      res.status(201).json({ success: true, message: `${entityName} berhasil ditambahkan.`, data: result.rows[0] });
    } catch (error) {
      res.status(500).json({ success: false, message: `Gagal menambahkan ${entityName}`, error: error.message });
    }
  });

  // PUT (UPDATE)
  app.put(`/api/content/${endpointPath}/:id`, async (req, res) => {
    try {
      const { id } = req.params;
      const { title, slug, description, image_url, author, category } = req.body;

      const store = db.getStore ? db.getStore() : null;
      if (store && store[tableName]) {
        const index = store[tableName].findIndex((x) => x.id === parseInt(id, 10));
        if (index === -1) return res.status(404).json({ success: false, message: `${entityName} tidak ditemukan` });

        if (title) store[tableName][index].title = title.trim();
        if (slug) store[tableName][index].slug = slug.trim().toLowerCase().replace(/\s+/g, '-');
        if (description !== undefined) store[tableName][index].description = description;
        if (image_url !== undefined) store[tableName][index].image_url = image_url;
        if (author) store[tableName][index].author = author;
        if (category) store[tableName][index].category = category;
        store[tableName][index].updated_at = new Date().toISOString();
        if (tableName === 'articles') {
          store.article_logs = store.article_logs || [];
          store.article_logs.unshift({
            id: store.article_logs.length + 1,
            article_id: parseInt(id, 10),
            article_title: store[tableName][index].title,
            admin_name: author || 'Admin ContentHub',
            action: 'UPDATE',
            created_at: new Date().toISOString()
          });
        }
        db.saveStore();

        return res.json({ success: true, message: `${entityName} berhasil diperbarui.`, data: store[tableName][index] });
      }

      const query = `
        UPDATE ${tableName}
        SET title = COALESCE($1, title),
            slug = COALESCE($2, slug),
            description = COALESCE($3, description),
            image_url = COALESCE($4, image_url),
            author = COALESCE($5, author),
            category = COALESCE($6, category),
            updated_at = NOW()
        WHERE id = $7
        RETURNING *;
      `;
      const result = await db.query(query, [title, slug, description, image_url, author, category, id]);
      if (result.rows.length === 0) return res.status(404).json({ success: false, message: `${entityName} tidak ditemukan` });

      if (tableName === 'articles') {
        db.query(
          'INSERT INTO article_logs (article_id, article_title, admin_name, action) VALUES ($1, $2, $3, $4)',
          [id, result.rows[0].title, author || 'Admin ContentHub', 'UPDATE']
        ).catch((e) => console.warn('Gagal mencatat log update artikel:', e.message));
      }

      res.json({ success: true, message: `${entityName} berhasil diperbarui.`, data: result.rows[0] });
    } catch (error) {
      res.status(500).json({ success: false, message: `Gagal memperbarui ${entityName}`, error: error.message });
    }
  });

  // DELETE
  app.delete(`/api/content/${endpointPath}/:id`, async (req, res) => {
    try {
      const { id } = req.params;
      const adminName = req.headers['x-admin-name'] || 'Admin ContentHub';
      const store = db.getStore ? db.getStore() : null;

      if (store && store[tableName]) {
        const index = store[tableName].findIndex((x) => x.id === parseInt(id, 10));
        if (index === -1) return res.status(404).json({ success: false, message: `${entityName} tidak ditemukan` });
        const deleted = store[tableName].splice(index, 1)[0];
        if (tableName === 'articles') {
          store.article_logs = store.article_logs || [];
          store.article_logs.unshift({
            id: store.article_logs.length + 1,
            article_id: parseInt(id, 10),
            article_title: deleted.title,
            admin_name: adminName,
            action: 'DELETE',
            created_at: new Date().toISOString()
          });
        }
        db.saveStore();
        return res.json({ success: true, message: `${entityName} '${deleted.title}' berhasil dihapus.` });
      }

      const result = await db.query(`DELETE FROM ${tableName} WHERE id = $1 RETURNING id, title`, [id]);
      if (result.rows.length === 0) return res.status(404).json({ success: false, message: `${entityName} tidak ditemukan` });

      if (tableName === 'articles') {
        db.query(
          'INSERT INTO article_logs (article_id, article_title, admin_name, action) VALUES ($1, $2, $3, $4)',
          [id, result.rows[0].title, adminName, 'DELETE']
        ).catch((e) => console.warn('Gagal mencatat log delete artikel:', e.message));
      }

      res.json({ success: true, message: `${entityName} '${result.rows[0].title}' berhasil dihapus.` });
    } catch (error) {
      res.status(500).json({ success: false, message: `Gagal menghapus ${entityName}`, error: error.message });
    }
  });
}

// Daftarkan route universal untuk masing-masing konten dinamis
registerUniversalContentRoutes('terms', 'terms_conditions', 'Syarat & Ketentuan');
registerUniversalContentRoutes('privacy', 'privacy_policies', 'Kebijakan & Privasi');
registerUniversalContentRoutes('partnerships', 'partnerships', 'Kerja Sama & Integrasi Canva');
registerUniversalContentRoutes('articles', 'articles', 'Artikel Blog');
registerUniversalContentRoutes('about', 'about_content', 'Konten Halaman About');

// Endpoint Audit Log Artikel (Mencatat semua aksi Admin)
app.get('/api/article-logs', async (req, res) => {
  try {
    const store = db.getStore ? db.getStore() : null;
    if (store && store.article_logs) {
      return res.json({ success: true, count: store.article_logs.length, data: store.article_logs });
    }
    const r = await db.query('SELECT * FROM article_logs ORDER BY created_at DESC LIMIT 50');
    res.json({ success: true, count: r.rows.length, data: r.rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Gagal memuat log artikel', error: err.message });
  }
});

// ==========================================
// 7. PENGATURAN WEB (WEB SETTINGS)
// General, Email System (SMTP & Templates), Payment Gateway
// ==========================================

// GET /api/settings
app.get('/api/settings', async (req, res) => {
  try {
    const maskEmailSettings = (emailObj) => {
      if (!emailObj) return emailObj;
      return {
        ...emailObj,
        smtp_pass: emailObj.smtp_pass ? '••••••••••••••••' : '',
      };
    };

    const store = db.getStore ? db.getStore() : null;
    if (store && store.web_settings) {
      const safeSettings = {
        ...store.web_settings,
        email: maskEmailSettings(store.web_settings.email),
      };
      return res.json({ success: true, data: safeSettings });
    }

    const result = await db.query('SELECT key, value FROM web_settings');
    const settings = {};
    result.rows.forEach((r) => {
      settings[r.key] = r.key === 'email' ? maskEmailSettings(r.value) : r.value;
    });
    res.json({ success: true, data: settings });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal memuat pengaturan web', error: error.message });
  }
});

// PUT /api/settings/general (General Settings: Tagline, Deskripsi, Logo, Favicon, Kontak)
app.put('/api/settings/general', async (req, res) => {
  try {
    const payload = req.body;
    const store = db.getStore ? db.getStore() : null;

    if (store) {
      store.web_settings.general = { ...store.web_settings.general, ...payload };
      db.saveStore();
      return res.json({ success: true, message: 'Pengaturan umum website berhasil disimpan.', data: store.web_settings.general });
    }

    await db.query(
      `INSERT INTO web_settings (key, value, updated_at) VALUES ('general', $1, NOW())
       ON CONFLICT (key) DO UPDATE SET value = $1, updated_at = NOW();`,
      [JSON.stringify(payload)]
    );
    res.json({ success: true, message: 'Pengaturan umum website berhasil disimpan.', data: payload });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal menyimpan pengaturan umum', error: error.message });
  }
});

// PUT /api/settings/email (Email System: SMTP & Templates)
app.put('/api/settings/email', async (req, res) => {
  try {
    const payload = { ...req.body };
    const isMaskedOrEmpty = (val) => !val || !String(val).trim() || /^•+$/.test(String(val).trim());
    const store = db.getStore ? db.getStore() : null;

    if (store) {
      if (isMaskedOrEmpty(payload.smtp_pass) && store.web_settings?.email?.smtp_pass) {
        payload.smtp_pass = store.web_settings.email.smtp_pass;
      }
      store.web_settings.email = { ...store.web_settings.email, ...payload };
      db.saveStore();
      return res.json({
        success: true,
        message: 'Konfigurasi SMTP dan Template Email berhasil disimpan.',
        data: { ...store.web_settings.email, smtp_pass: store.web_settings.email.smtp_pass ? '••••••••••••••••' : '' },
      });
    }

    if (isMaskedOrEmpty(payload.smtp_pass)) {
      const existingRes = await db.query("SELECT value FROM web_settings WHERE key = 'email'");
      if (existingRes.rows.length > 0 && existingRes.rows[0].value?.smtp_pass) {
        payload.smtp_pass = existingRes.rows[0].value.smtp_pass;
      }
    }

    await db.query(
      `INSERT INTO web_settings (key, value, updated_at) VALUES ('email', $1, NOW())
       ON CONFLICT (key) DO UPDATE SET value = $1, updated_at = NOW();`,
      [JSON.stringify(payload)]
    );
    res.json({
      success: true,
      message: 'Konfigurasi SMTP dan Template Email berhasil disimpan.',
      data: { ...payload, smtp_pass: payload.smtp_pass ? '••••••••••••••••' : '' },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal menyimpan konfigurasi email', error: error.message });
  }
});

// POST /api/settings/email/test (Kirim Test Email SMTP)
app.post('/api/settings/email/test', async (req, res) => {
  try {
    const { test_email = 'customer@example.com' } = req.body;
    const subject = 'Test Pengiriman Email Sistem ContentHub';
    const bodyText = `Halo!\n\nIni adalah email uji coba dari panel Admin Pengaturan Email ContentHub.\nKredensial SMTP dan sistem pengiriman notifikasi berfungsi secara normal.\n\nSalam,\nTim Pengembang Amigos`;
    const htmlContent = generateEmailHtml({
      title: 'Uji Coba Pengiriman Email Berhasil',
      subtitle: 'Koneksi SMTP ContentHub aktif dan berjalan normal',
      name: 'Administrator',
      bodyContent: `
        <p>Ini adalah email uji coba dari panel Admin <strong>Pengaturan Email ContentHub</strong>.</p>
        <p style="color:#475569;font-size:13px;">Seluruh notifikasi akun, OTP lupa kata sandi, konfirmasi transaksi, dan pengingat jadwal kini tampil dengan branding resmi ContentHub.</p>
      `,
    });

    const sendRes = await sendEmailNotification(test_email, subject, bodyText, 'general', htmlContent);
    if (sendRes?.simulated) {
      return res.json({
        success: true,
        simulated: true,
        delivered: false,
        message: `Mode Simulasi: Kredensial SMTP asli (App Password Gmail) belum terkonfigurasi di server Vercel maupun Pengaturan Email Admin, sehingga email ke ${test_email} belum terkirim.`,
      });
    }
    res.json({
      success: true,
      simulated: false,
      delivered: true,
      message: `Email uji coba berhasil dikirim ke ${test_email}. Silakan periksa kotak masuk / folder spam Anda.`,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal mengirim test email', error: error.message });
  }
});

// PUT /api/settings/payment-gateway (Payment Gateway: Mode & Credentials)
app.put('/api/settings/payment-gateway', async (req, res) => {
  try {
    const payload = req.body;
    const store = db.getStore ? db.getStore() : null;

    if (store) {
      store.web_settings.payment_gateway = { ...store.web_settings.payment_gateway, ...payload };
      db.saveStore();
      return res.json({ success: true, message: 'Kredensial Payment Gateway & Transaksi berhasil disimpan.', data: store.web_settings.payment_gateway });
    }

    await db.query(
      `INSERT INTO web_settings (key, value, updated_at) VALUES ('payment_gateway', $1, NOW())
       ON CONFLICT (key) DO UPDATE SET value = $1, updated_at = NOW();`,
      [JSON.stringify(payload)]
    );
    res.json({ success: true, message: 'Kredensial Payment Gateway & Transaksi berhasil disimpan.', data: payload });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal menyimpan kredensial payment gateway', error: error.message });
  }
});

// ==========================================
// 7B. HERO SLIDES (CMS CAROUSEL DINAMIS)
// ==========================================

// GET /api/hero-slides (Publik: hanya slide aktif)
app.get('/api/hero-slides', async (req, res) => {
  try {
    const store = db.getStore ? db.getStore() : null;
    if (store && store.hero_slides) {
      const activeSlides = store.hero_slides
        .filter((s) => s.is_active === true)
        .sort((a, b) => (a.order_index || 0) - (b.order_index || 0) || a.id - b.id);
      return res.json({ success: true, count: activeSlides.length, data: activeSlides });
    }

    const result = await db.query(
      'SELECT * FROM hero_slides WHERE is_active = TRUE ORDER BY order_index ASC, id ASC'
    );
    res.json({ success: true, count: result.rows.length, data: result.rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal memuat hero slides', error: error.message });
  }
});

// GET /api/admin/hero-slides (Admin: semua slide termasuk nonaktif)
app.get('/api/admin/hero-slides', async (req, res) => {
  try {
    const store = db.getStore ? db.getStore() : null;
    if (store && store.hero_slides) {
      const allSlides = [...store.hero_slides].sort(
        (a, b) => (a.order_index || 0) - (b.order_index || 0) || a.id - b.id
      );
      return res.json({ success: true, count: allSlides.length, data: allSlides });
    }

    const result = await db.query(
      'SELECT * FROM hero_slides ORDER BY order_index ASC, id ASC'
    );
    res.json({ success: true, count: result.rows.length, data: result.rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal memuat daftar hero slides untuk admin', error: error.message });
  }
});

// POST /api/admin/hero-slides (Admin: Tambah slide baru)
app.post('/api/admin/hero-slides', async (req, res) => {
  try {
    const { title, subtitle, image_url, cta_text, cta_link, order_index, is_active } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Judul banner (title) wajib diisi' });
    }
    if (!image_url || !image_url.trim()) {
      return res.status(400).json({ success: false, message: 'URL gambar banner (image_url) wajib diisi' });
    }

    const parsedOrder = order_index !== undefined ? parseInt(order_index, 10) || 0 : 0;
    const parsedActive = is_active !== undefined ? Boolean(is_active) : true;

    if (db.isPostgres && db.isPostgres()) {
      const result = await db.query(
        `INSERT INTO hero_slides (title, subtitle, image_url, cta_text, cta_link, order_index, is_active, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
         RETURNING *`,
        [title.trim(), subtitle ? subtitle.trim() : '', image_url.trim(), cta_text ? cta_text.trim() : '', cta_link ? cta_link.trim() : '', parsedOrder, parsedActive]
      );
      return res.status(201).json({ success: true, message: 'Hero slide berhasil ditambahkan', data: result.rows[0] });
    }

    const store = db.getStore ? db.getStore() : null;
    if (store) {
      if (!store.hero_slides) store.hero_slides = [];
      const newId = store.hero_slides.length > 0 ? Math.max(...store.hero_slides.map((s) => s.id)) + 1 : 1;
      const newSlide = {
        id: newId,
        title: title.trim(),
        subtitle: subtitle ? subtitle.trim() : '',
        image_url: image_url.trim(),
        cta_text: cta_text ? cta_text.trim() : '',
        cta_link: cta_link ? cta_link.trim() : '',
        order_index: parsedOrder,
        is_active: parsedActive,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      store.hero_slides.push(newSlide);
      db.saveStore();
      return res.status(201).json({ success: true, message: 'Hero slide berhasil ditambahkan', data: newSlide });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal menambahkan hero slide', error: error.message });
  }
});

// PUT /api/admin/hero-slides/:id (Admin: Perbarui slide)
app.put('/api/admin/hero-slides/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { title, subtitle, image_url, cta_text, cta_link, order_index, is_active } = req.body;

    if (db.isPostgres && db.isPostgres()) {
      const check = await db.query('SELECT * FROM hero_slides WHERE id = $1', [id]);
      if (check.rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Hero slide tidak ditemukan' });
      }

      const current = check.rows[0];
      const updatedTitle = title !== undefined ? title.trim() : current.title;
      const updatedSubtitle = subtitle !== undefined ? subtitle.trim() : current.subtitle;
      const updatedImageUrl = image_url !== undefined ? image_url.trim() : current.image_url;
      const updatedCtaText = cta_text !== undefined ? cta_text.trim() : current.cta_text;
      const updatedCtaLink = cta_link !== undefined ? cta_link.trim() : current.cta_link;
      const updatedOrder = order_index !== undefined ? parseInt(order_index, 10) || 0 : current.order_index;
      const updatedActive = is_active !== undefined ? Boolean(is_active) : current.is_active;

      const result = await db.query(
        `UPDATE hero_slides
         SET title = $1, subtitle = $2, image_url = $3, cta_text = $4, cta_link = $5, order_index = $6, is_active = $7, updated_at = NOW()
         WHERE id = $8
         RETURNING *`,
        [updatedTitle, updatedSubtitle, updatedImageUrl, updatedCtaText, updatedCtaLink, updatedOrder, updatedActive, id]
      );

      return res.json({ success: true, message: 'Hero slide berhasil diperbarui', data: result.rows[0] });
    }

    const store = db.getStore ? db.getStore() : null;
    if (store && store.hero_slides) {
      const idx = store.hero_slides.findIndex((s) => s.id === parseInt(id, 10));
      if (idx === -1) return res.status(404).json({ success: false, message: 'Hero slide tidak ditemukan' });

      if (title !== undefined) store.hero_slides[idx].title = title.trim();
      if (subtitle !== undefined) store.hero_slides[idx].subtitle = subtitle.trim();
      if (image_url !== undefined) store.hero_slides[idx].image_url = image_url.trim();
      if (cta_text !== undefined) store.hero_slides[idx].cta_text = cta_text.trim();
      if (cta_link !== undefined) store.hero_slides[idx].cta_link = cta_link.trim();
      if (order_index !== undefined) store.hero_slides[idx].order_index = parseInt(order_index, 10) || 0;
      if (is_active !== undefined) store.hero_slides[idx].is_active = Boolean(is_active);
      store.hero_slides[idx].updated_at = new Date().toISOString();

      db.saveStore();
      return res.json({ success: true, message: 'Hero slide berhasil diperbarui', data: store.hero_slides[idx] });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal memperbarui hero slide', error: error.message });
  }
});

// DELETE /api/admin/hero-slides/:id (Admin: Hapus slide)
app.delete('/api/admin/hero-slides/:id', async (req, res) => {
  try {
    const { id } = req.params;

    if (db.isPostgres && db.isPostgres()) {
      const result = await db.query('DELETE FROM hero_slides WHERE id = $1 RETURNING id, title', [id]);
      if (result.rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Hero slide tidak ditemukan' });
      }
      return res.json({ success: true, message: `Hero slide '${result.rows[0].title}' berhasil dihapus` });
    }

    const store = db.getStore ? db.getStore() : null;
    if (store && store.hero_slides) {
      const idx = store.hero_slides.findIndex((s) => s.id === parseInt(id, 10));
      if (idx === -1) return res.status(404).json({ success: false, message: 'Hero slide tidak ditemukan' });

      const deleted = store.hero_slides.splice(idx, 1)[0];
      db.saveStore();
      return res.json({ success: true, message: `Hero slide '${deleted.title}' berhasil dihapus` });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal menghapus hero slide', error: error.message });
  }
});

// ==========================================
// 8. ADMIN STATISTIK (DASHBOARD STATS)
// ==========================================
app.get('/api/admin/stats', async (req, res) => {
  try {
    const store = db.getStore ? db.getStore() : null;

    if (store) {
      const paidOrders = store.orders.filter((o) => o.status === 'Paid');
      const pendingOrders = store.orders.filter((o) => o.status === 'Pending');
      const totalRevenue = paidOrders.reduce((sum, o) => sum + parseFloat(o.total_amount || 0), 0);
      const totalUsers = store.users.length;
      const totalCustomers = store.users.filter((u) => u.role === 'customer').length;
      const scheduledPosts = store.content_posts.filter((p) => p.status === 'Scheduled').length;

      return res.json({
        success: true,
        data: {
          total_revenue: totalRevenue,
          total_orders: store.orders.length,
          paid_orders: paidOrders.length,
          pending_orders: pendingOrders.length,
          total_users: totalUsers,
          total_customers: totalCustomers,
          scheduled_posts: scheduledPosts,
        },
      });
    }

    const revenueQuery = `SELECT COALESCE(SUM(total_amount), 0) AS total_revenue FROM orders WHERE status = 'Paid';`;
    const ordersCountQuery = `SELECT COUNT(*) AS total_orders, COUNT(CASE WHEN status = 'Paid' THEN 1 END) AS paid_orders, COUNT(CASE WHEN status = 'Pending' THEN 1 END) AS pending_orders FROM orders;`;
    const usersCountQuery = `SELECT COUNT(*) AS total_users, COUNT(CASE WHEN role = 'customer' THEN 1 END) AS total_customers FROM users;`;

    const [revenueRes, ordersRes, usersRes] = await Promise.all([db.query(revenueQuery), db.query(ordersCountQuery), db.query(usersCountQuery)]);

    res.json({
      success: true,
      data: {
        total_revenue: parseFloat(revenueRes.rows[0].total_revenue),
        total_orders: parseInt(ordersRes.rows[0].total_orders, 10),
        paid_orders: parseInt(ordersRes.rows[0].paid_orders, 10),
        pending_orders: parseInt(ordersRes.rows[0].pending_orders, 10),
        total_users: parseInt(usersRes.rows[0].total_users, 10),
        total_customers: parseInt(usersRes.rows[0].total_customers, 10),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal mengambil statistik dashboard', error: error.message });
  }
});

// ==========================================
// MODUL CMS KELOLA TEMPLATE & TEMPLATE LIBRARY
// (Admin CRUD & User Workspace Library)
// ==========================================

// Helper validasi tautan Canva
function validateCanvaUrl(url) {
  if (!url || typeof url !== 'string') {
    return { valid: false, message: 'URL template Canva wajib diisi.' };
  }
  const trimmed = url.trim();
  if (!trimmed.toLowerCase().includes('canva.com')) {
    return { valid: false, message: 'URL template harus berasal dari domain resmi Canva (canva.com).' };
  }
  if (trimmed.toLowerCase().includes('/edit')) {
    return { valid: false, message: 'Gunakan Template Link Canva (mode=preview), bukan link editor (/edit) agar desain master tidak rusak.' };
  }
  if (!trimmed.includes('mode=preview')) {
    return { valid: false, message: 'Gunakan Template Link Canva (mode=preview), bukan link editor (/edit) agar desain master tidak rusak.' };
  }
  return { valid: true, cleanUrl: trimmed };
}

// Helper ekstraksi user id dan role dari request
function extractUserFromRequest(req) {
  let userId = req.query.user_id || req.query.id || req.headers['x-user-id'];
  let role = null;
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    try {
      const raw = authHeader.split(' ')[1];
      if (raw.includes('.')) {
        const decoded = JSON.parse(Buffer.from(raw.split('.')[1], 'base64').toString('utf8'));
        if (!userId) userId = decoded.id || decoded.userId || decoded.sub;
        if (!role) role = decoded.role;
      } else {
        const decoded = JSON.parse(Buffer.from(raw, 'base64').toString('ascii'));
        if (!userId) userId = decoded.id || decoded.userId;
        if (!role) role = decoded.role;
      }
    } catch (e) {}
  }
  return { userId: userId ? parseInt(userId, 10) : null, role };
}

// GET /api/template-categories - Daftar kategori template
app.get('/api/template-categories', async (req, res) => {
  try {
    const result = await db.query('SELECT * FROM template_categories ORDER BY id ASC');
    res.json({ success: true, data: result.rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal memuat kategori template.' });
  }
});

// 1. GET /api/admin/templates - Daftar seluruh template untuk Admin
app.get('/api/admin/templates', async (req, res) => {
  try {
    const { search, category, format, tier } = req.query;
    let query = 'SELECT * FROM content_templates WHERE 1=1';
    const params = [];

    if (category && category !== 'all' && category !== 'Semua') {
      params.push(category);
      query += ` AND category = $${params.length}`;
    }

    if (format && format !== 'all' && format !== 'Semua') {
      params.push(format);
      query += ` AND format_ratio = $${params.length}`;
    }

    if (tier && tier !== 'all' && tier !== 'Semua') {
      params.push(tier.toLowerCase());
      query += ` AND LOWER(access_tier) = $${params.length}`;
    }

    if (search && search.trim()) {
      params.push(`%${search.trim().toLowerCase()}%`);
      query += ` AND (LOWER(title) LIKE $${params.length} OR LOWER(COALESCE(description, '')) LIKE $${params.length})`;
    }

    query += ' ORDER BY created_at DESC';

    const result = await db.query(query, params);
    res.json({
      success: true,
      data: result.rows,
      total: result.rows.length
    });
  } catch (error) {
    console.error('Error fetching admin templates:', error);
    res.status(500).json({ success: false, message: 'Gagal memuat daftar template.', error: error.message });
  }
});

// 2. POST /api/admin/templates - Tambah template baru
app.post('/api/admin/templates', async (req, res) => {
  try {
    const {
      title,
      description = '',
      category = 'Promosi',
      format_ratio = '1:1',
      access_tier = 'free',
      thumbnail_url,
      canva_url,
      is_active = true
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Judul template wajib diisi.' });
    }

    if (!thumbnail_url || !thumbnail_url.trim()) {
      return res.status(400).json({ success: false, message: 'URL thumbnail desain wajib diisi.' });
    }

    const canvaVal = validateCanvaUrl(canva_url);
    if (!canvaVal.valid) {
      return res.status(400).json({ success: false, message: canvaVal.message });
    }

    const cleanTitle = title.trim();
    const cleanDesc = (description || '').trim();
    const cleanCategory = category || 'Promosi';
    const cleanFormat = format_ratio || '1:1';
    const cleanTier = (access_tier || 'free').toLowerCase() === 'premium' ? 'premium' : 'free';
    const cleanThumbnail = thumbnail_url.trim();
    const cleanCanvaUrl = canvaVal.cleanUrl;
    const activeBool = is_active !== false;
    const isPremiumBool = cleanTier === 'premium';

    const result = await db.query(
      `INSERT INTO content_templates (
        title, description, category, format_ratio, access_tier, thumbnail_url, canva_url, is_active, created_at, updated_at,
        copywriting_idea, canva_link, is_premium
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW(), $9, $10, $11)
      RETURNING *;`,
      [
        cleanTitle, cleanDesc, cleanCategory, cleanFormat, cleanTier, cleanThumbnail, cleanCanvaUrl, activeBool,
        cleanDesc, cleanCanvaUrl, isPremiumBool
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Template berhasil ditambahkan.',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error creating template:', error);
    res.status(500).json({ success: false, message: 'Gagal menambahkan template.', error: error.message });
  }
});

// 3. PUT /api/admin/templates/:id - Update template yang ada
app.put('/api/admin/templates/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const resolvedId = parseInt(id, 10);
    if (!resolvedId) {
      return res.status(400).json({ success: false, message: 'ID template tidak valid.' });
    }

    const existingRes = await db.query('SELECT * FROM content_templates WHERE id = $1', [resolvedId]);
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Template tidak ditemukan.' });
    }
    const current = existingRes.rows[0];

    const {
      title = current.title,
      description = current.description,
      category = current.category,
      format_ratio = current.format_ratio,
      access_tier = current.access_tier,
      thumbnail_url = current.thumbnail_url,
      canva_url = current.canva_url,
      is_active = current.is_active
    } = req.body;

    if (canva_url) {
      const canvaVal = validateCanvaUrl(canva_url);
      if (!canvaVal.valid) {
        return res.status(400).json({ success: false, message: canvaVal.message });
      }
    }

    const cleanTitle = (title || current.title).trim();
    const cleanDesc = (description !== undefined ? description : current.description || '').trim();
    const cleanCategory = category || current.category || 'Promosi';
    const cleanFormat = format_ratio || current.format_ratio || '1:1';
    const cleanTier = ((access_tier || current.access_tier || 'free').toLowerCase() === 'premium') ? 'premium' : 'free';
    const cleanThumbnail = (thumbnail_url || current.thumbnail_url).trim();
    const cleanCanvaUrl = (canva_url || current.canva_url).trim();
    const activeBool = is_active !== undefined ? Boolean(is_active) : current.is_active;
    const isPremiumBool = cleanTier === 'premium';

    const updateRes = await db.query(
      `UPDATE content_templates
       SET title = $1, description = $2, category = $3, format_ratio = $4, access_tier = $5,
           thumbnail_url = $6, canva_url = $7, is_active = $8, updated_at = NOW(),
           copywriting_idea = $9, canva_link = $10, is_premium = $11
       WHERE id = $12
       RETURNING *;`,
      [
        cleanTitle, cleanDesc, cleanCategory, cleanFormat, cleanTier,
        cleanThumbnail, cleanCanvaUrl, activeBool,
        cleanDesc, cleanCanvaUrl, isPremiumBool,
        resolvedId
      ]
    );

    res.json({
      success: true,
      message: 'Template berhasil diperbarui.',
      data: updateRes.rows[0]
    });
  } catch (error) {
    console.error('Error updating template:', error);
    res.status(500).json({ success: false, message: 'Gagal memperbarui template.', error: error.message });
  }
});

// 4. DELETE /api/admin/templates/:id - Hapus template
app.delete('/api/admin/templates/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const resolvedId = parseInt(id, 10);
    if (!resolvedId) {
      return res.status(400).json({ success: false, message: 'ID template tidak valid.' });
    }

    const deleteRes = await db.query('DELETE FROM content_templates WHERE id = $1 RETURNING id;', [resolvedId]);
    if (deleteRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Template tidak ditemukan atau sudah dihapus.' });
    }

    res.json({
      success: true,
      message: 'Template berhasil dihapus secara permanen.'
    });
  } catch (error) {
    console.error('Error deleting template:', error);
    res.status(500).json({ success: false, message: 'Gagal menghapus template.', error: error.message });
  }
});

// 5. GET /api/templates - Endpoint Template Library Workspace Pengguna (dengan Tier Protection)
app.get('/api/templates', async (req, res) => {
  try {
    const { category, format, search, tier: filterTier } = req.query;
    const { userId } = extractUserFromRequest(req);

    // Cek tier user saat ini (default 'free' jika tidak login atau belum langganan)
    let userTier = 'free';
    if (userId) {
      userTier = await getUserSubscriptionTier(userId);
    }
    const hasFullAccess = userTier === 'pro' || userTier === 'plus' || userTier === 'admin';

    let query = 'SELECT * FROM content_templates WHERE is_active = TRUE';
    const params = [];

    // Filter kategori
    if (category && category !== 'all' && category !== 'Semua' && category !== 'Semua Template') {
      params.push(category);
      query += ` AND category = $${params.length}`;
    }

    // Filter format rasio (1:1, 9:16)
    if (format && format !== 'all' && format !== 'Semua') {
      params.push(format);
      query += ` AND format_ratio = $${params.length}`;
    }

    // Filter tier (jika dipanggil spesifik)
    if (filterTier && filterTier !== 'all' && filterTier !== 'Semua') {
      params.push(filterTier.toLowerCase());
      query += ` AND LOWER(access_tier) = $${params.length}`;
    }

    // Filter search keyword
    if (search && search.trim()) {
      params.push(`%${search.trim().toLowerCase()}%`);
      query += ` AND (LOWER(title) LIKE $${params.length} OR LOWER(COALESCE(description, '')) LIKE $${params.length})`;
    }

    query += ' ORDER BY created_at DESC';

    const result = await db.query(query, params);

    // Keamanan / Proteksi Tier: Sembunyikan canva_url untuk template premium jika pengguna masih Free
    const securedTemplates = result.rows.map((tmpl) => {
      const isPremium = (tmpl.access_tier || '').toLowerCase() === 'premium';
      const isLocked = isPremium && !hasFullAccess;

      return {
        id: tmpl.id,
        title: tmpl.title,
        description: tmpl.description || tmpl.copywriting_idea || '',
        category: tmpl.category || 'Promosi',
        format_ratio: tmpl.format_ratio || '1:1',
        access_tier: tmpl.access_tier || (tmpl.is_premium ? 'premium' : 'free'),
        thumbnail_url: tmpl.thumbnail_url,
        canva_url: isLocked ? null : (tmpl.canva_url || tmpl.canva_link),
        is_locked: isLocked,
        is_active: tmpl.is_active,
        created_at: tmpl.created_at,
        updated_at: tmpl.updated_at
      };
    });

    res.json({
      success: true,
      data: securedTemplates,
      meta: {
        total: securedTemplates.length,
        user_tier: userTier,
        has_full_access: hasFullAccess
      }
    });
  } catch (error) {
    console.error('Error fetching workspace templates:', error);
    res.status(500).json({ success: false, message: 'Gagal memuat template library.', error: error.message });
  }
});


// Jalankan Server Backend dengan fallback port otomatis jika port default terisi
function startServer(portToUse) {
  const currentPort = parseInt(portToUse, 10) || 5000;
  const server = app.listen(currentPort, () => {
    console.log(`🚀 ContentHub Backend Server v2.0 aktif pada http://localhost:${currentPort}`);
    console.log(`📡 Status Database: ${db.isPostgres ? (db.isPostgres() ? 'Neon PostgreSQL Connected' : 'Local Fallback Storage Active') : 'Active'}`);
    
    // Inisialisasi background cron scheduler notifikasi otomatis presisi menit
    initNotificationScheduler();
  });

  server.on('error', (err) => {
    if ((err.code === 'EADDRINUSE' || err.code === 'EACCES') && currentPort < 5010) {
      const nextPort = currentPort + 1;
      console.warn(`⚠️  Port ${currentPort} sedang digunakan / diblokir (${err.code}). Mencoba port ${nextPort}...`);
      startServer(nextPort);
    } else {
      console.error('Server listen error:', err);
    }
  });
}

if (!process.env.VERCEL) {
  startServer(PORT);
}

module.exports = app;