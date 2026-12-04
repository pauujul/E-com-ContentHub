import React, { useState, useEffect } from 'react';
import { Link, useSearchParams, useNavigate, useLocation } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useUpgradeModal } from '../context/UpgradeModalContext';
import {
  TEMPLATE_LINK_MODES,
  TEMPLATE_LINK_STORAGE_KEY,
  saveTemplateLinkContext,
  clearTemplateLinkContext,
  getPendingTemplateForCalendar,
  clearPendingTemplateForCalendar,
  getLocalTimezoneBadge,
} from '../utils/templateLinkContext';

function getTodayLocalISO() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export default function AddTemplatePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser } = useAuth();
  const { openUpgradeModal } = useUpgradeModal();

  const dateParam = searchParams.get('date');
  const timeParam = searchParams.get('time') || '19:00';
  const restoreDraftParam = searchParams.get('restoreDraft') === '1';

  const getInitialDraft = () => {
    const stateDraft = location.state?.restoreDraft || null;
    if (stateDraft && stateDraft.mode === TEMPLATE_LINK_MODES.CREATE_WITH_TEMPLATE) {
      return stateDraft;
    }
    if (restoreDraftParam) {
      try {
        const raw = sessionStorage.getItem(TEMPLATE_LINK_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.mode === TEMPLATE_LINK_MODES.CREATE_WITH_TEMPLATE) {
            return parsed;
          }
        }
      } catch (e) {}
    }
    return null;
  };

  const initialDraft = getInitialDraft();

  const [scheduledDate, setScheduledDate] = useState(
    initialDraft?.date || (dateParam && dateParam.includes('-') ? dateParam : getTodayLocalISO())
  );
  const [scheduledTime, setScheduledTime] = useState(
    initialDraft?.time || (timeParam && timeParam.length >= 5 ? timeParam.slice(0, 5) : '19:00')
  );
  const [postTitle, setPostTitle] = useState(initialDraft?.title || 'Agenda Konten Baru Canva');
  const [platform, setPlatform] = useState(initialDraft?.platform || 'Instagram');
  const [caption, setCaption] = useState(
    initialDraft?.caption ?? 'Draf konten terjadwal via ContentHub & Canva integration.'
  );
  const [pendingTemplate, setPendingTemplate] = useState(() => getPendingTemplateForCalendar());
  const [saving, setSaving] = useState(false);
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    if (!restoreDraftParam && dateParam && dateParam.includes('-')) {
      setScheduledDate(dateParam);
    }
    if (!restoreDraftParam && timeParam) {
      setScheduledTime(timeParam.slice(0, 5));
    }
  }, [dateParam, timeParam, restoreDraftParam]);

  const parsedTargetDate = new Date(`${scheduledDate || getTodayLocalISO()}T${scheduledTime || '19:00'}:00`);
  const isValidDate = !isNaN(parsedTargetDate.getTime());
  const formattedDateTitle = isValidDate
    ? parsedTargetDate.toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : 'Tanggal Belum Dipilih';

  const tzLabel = getLocalTimezoneBadge();

  const validateScheduleForm = () => {
    if (!postTitle.trim()) {
      setValidationError('Harap isi Judul Postingan / Agenda terlebih dahulu.');
      return false;
    }
    if (!platform.trim()) {
      setValidationError('Harap pilih Platform media sosial terlebih dahulu.');
      return false;
    }
    if (!scheduledDate || !scheduledTime || !isValidDate) {
      setValidationError('Harap tentukan Tanggal dan Jam Upload yang valid terlebih dahulu.');
      return false;
    }
    setValidationError('');
    return true;
  };

  // Simpan jadwal ke Kalender (jika ada pendingTemplate dari Template Library, ikut tersimpan otomatis)
  const handleSaveDraft = async () => {
    if (!validateScheduleForm()) return;

    setSaving(true);
    try {
      const scheduledIsoString = parsedTargetDate.toISOString();

      const res = await api.createPost({
        user_id: currentUser?.id || 1,
        judul: postTitle.trim(),
        caption: caption.trim(),
        platform,
        category: 'Promosi UMKM',
        scheduled_at: scheduledIsoString,
        status: 'Scheduled',
        stage: 'scheduled',
        template_id: pendingTemplate?.template_id || null,
        template_title: pendingTemplate?.template_title || null,
        canva_url: pendingTemplate?.canva_url || null,
        thumbnail_url: pendingTemplate?.thumbnail_url || null,
      });

      clearTemplateLinkContext();
      clearPendingTemplateForCalendar();
      window.dispatchEvent(new CustomEvent('contenthub:schedule-updated'));

      const emailNotif = res?.email_notification;
      const emailStatus = emailNotif?.delivered
        ? 'sent'
        : emailNotif?.simulated
        ? 'simulated'
        : emailNotif?.error
        ? 'failed'
        : emailNotif?.skippedReason || 'none';

      const targetMonth = parsedTargetDate.getMonth();
      const targetYear = parsedTargetDate.getFullYear();
      const createdId = res?.data?.id || '';
      const tplQuery = pendingTemplate?.template_title
        ? `&templateTitle=${encodeURIComponent(pendingTemplate.template_title)}`
        : '';

      navigate(
        `/calendar?month=${targetMonth}&year=${targetYear}&scheduled=1&newPostId=${createdId}${tplQuery}&emailStatus=${encodeURIComponent(
          emailStatus
        )}`
      );
    } catch (err) {
      console.error('Error creating post draft:', err);
      if (err.response?.data?.code === 'FREE_WEEKLY_LIMIT_REACHED' || err.message?.includes('kuota')) {
        openUpgradeModal({
          reason: 'agenda_limit',
          currentCount: 3,
          maxLimit: 3,
        });
      } else {
        setValidationError(err.response?.data?.message || 'Gagal menyimpan agenda.');
      }
    } finally {
      setSaving(false);
    }
  };

  // Navigasi ke Template Library (mode 'create-with-template') sama seperti tombol Tambahkan Template di Detail Agenda
  const handleOpenTemplateForSchedule = () => {
    const safeDate = scheduledDate || getTodayLocalISO();
    const safeTime = scheduledTime || '19:00';
    const safeDateObj = new Date(`${safeDate}T${safeTime}:00`);
    const safeIso = !isNaN(safeDateObj.getTime()) ? safeDateObj.toISOString() : new Date().toISOString();
    const safeTitle = postTitle.trim() || 'Agenda Konten Baru Canva';

    const draftContext = {
      mode: TEMPLATE_LINK_MODES.CREATE_WITH_TEMPLATE,
      title: safeTitle,
      judul: safeTitle,
      platform: platform || 'Instagram',
      caption: caption.trim(),
      date: safeDate,
      time: safeTime,
      displayDate: formattedDateTitle,
      scheduledAt: safeIso,
      category: 'Promosi UMKM',
      status: 'Scheduled',
      stage: 'scheduled',
      returnTo: `/templates/add?date=${encodeURIComponent(safeDate)}&time=${encodeURIComponent(safeTime)}&restoreDraft=1`,
    };

    saveTemplateLinkContext(draftContext);
    navigate('/templates?mode=create-with-template', {
      state: { templateLinkContext: draftContext },
    });
  };

  return (
    <div className="min-h-screen bg-slate-50/70 text-slate-800">
      <Sidebar />

      <main className="ml-0 md:ml-64 p-6 sm:p-8 lg:p-10 min-h-screen flex items-center justify-center relative overflow-hidden">
        <div className="absolute top-[-10%] right-[-5%] w-96 h-96 bg-primary/5 rounded-full blur-[100px] pointer-events-none"></div>
        <div className="absolute bottom-[-10%] left-[5%] w-80 h-80 bg-blue-500/5 rounded-full blur-[80px] pointer-events-none"></div>

        <section className="max-w-xl w-full relative z-10">
          <div className="mb-4 flex items-center gap-2">
            <Link to="/calendar" className="flex items-center gap-1.5 text-slate-400 hover:text-primary transition-colors text-xs font-bold">
              <span className="material-symbols-outlined text-base">arrow_back</span>
              Kembali ke Kalender
            </Link>
          </div>

          <div className="bg-white rounded-3xl p-6 sm:p-8 md:p-10 shadow-lg text-center relative overflow-hidden border border-slate-200">
            <div className="mb-6 flex flex-col items-center">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-4 shadow-xs">
                <span className="material-symbols-outlined text-3xl">
                  event_available
                </span>
              </div>
              <span className="inline-block px-3.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-extrabold uppercase tracking-widest mb-2 border border-emerald-200">
                Jadwal Terpilih Presisi
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 mb-1">
                {formattedDateTitle}
              </h2>
              <p className="text-primary font-extrabold text-sm mb-2">
                Pukul {scheduledTime} {tzLabel}
              </p>
              <p className="text-slate-500 max-w-md mx-auto text-xs font-medium leading-relaxed">
                Lengkapi detail jadwal konten Anda, lalu simpan langsung atau pilih template desain Canva untuk ditautkan.
              </p>
            </div>

            {pendingTemplate && (
              <div className="mb-5 p-3.5 rounded-2xl bg-cyan-50 border border-cyan-200 flex items-center justify-between gap-3 text-left">
                <div className="flex items-center gap-3 min-w-0">
                  {pendingTemplate.thumbnail_url ? (
                    <img
                      src={pendingTemplate.thumbnail_url}
                      alt={pendingTemplate.template_title}
                      className="w-11 h-11 rounded-xl object-cover border border-cyan-200 flex-shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-xl bg-cyan-100 text-cyan-800 flex items-center justify-center flex-shrink-0">
                      <span className="material-symbols-outlined text-xl">palette</span>
                    </div>
                  )}
                  <div className="min-w-0">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-700 block">
                      Template Canva Terhubung
                    </span>
                    <p className="text-xs font-extrabold text-slate-900 truncate">
                      {pendingTemplate.template_title}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    clearPendingTemplateForCalendar();
                    setPendingTemplate(null);
                  }}
                  className="text-[11px] font-bold text-slate-500 hover:text-red-600 px-2 py-1 rounded-lg hover:bg-white transition-colors cursor-pointer flex-shrink-0"
                >
                  Lepas
                </button>
              </div>
            )}

            {validationError && (
              <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2 text-left">
                <span className="material-symbols-outlined text-base text-red-600 flex-shrink-0">error</span>
                <span>{validationError}</span>
              </div>
            )}

            {/* Form Jadwal Konten */}
            <div className="space-y-4 text-left mb-6">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
                  Judul Postingan / Agenda <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={postTitle}
                  onChange={(e) => {
                    setPostTitle(e.target.value);
                    if (validationError) setValidationError('');
                  }}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-bold text-slate-800 focus:ring-2 focus:ring-primary focus:outline-none"
                  placeholder="Contoh: Promo Flash Sale Donat Cokelat Lumer"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Platform <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 focus:ring-2 focus:ring-primary"
                  >
                    <option value="Instagram">Instagram</option>
                    <option value="TikTok">TikTok</option>
                    <option value="Facebook">Facebook</option>
                    <option value="Threads">Threads</option>
                    <option value="YouTube">YouTube</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Status
                  </label>
                  <input
                    type="text"
                    readOnly
                    value="Terjadwal di Kalender"
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Tanggal Upload <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => {
                      setScheduledDate(e.target.value);
                      if (validationError) setValidationError('');
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 focus:ring-2 focus:ring-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Jam Upload ({tzLabel}) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="time"
                    value={scheduledTime}
                    onChange={(e) => {
                      setScheduledTime(e.target.value);
                      if (validationError) setValidationError('');
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 focus:ring-2 focus:ring-primary focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
                  Caption / Catatan
                </label>
                <textarea
                  rows="3"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 text-xs text-slate-700 focus:ring-2 focus:ring-primary focus:outline-none leading-relaxed"
                  placeholder="Naskah promosi atau deskripsi konten..."
                ></textarea>
              </div>

              {currentUser?.email && (
                <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200/80 flex items-start gap-2.5 text-[11px] text-blue-900">
                  <span className="material-symbols-outlined text-base text-primary mt-0.5 flex-shrink-0">mark_email_read</span>
                  <span>
                    Notifikasi <strong>Jadwal Konten Berhasil Disimpan</strong> &amp; <strong>Pengingat Otomatis</strong> disiapkan untuk dikirim ke{' '}
                    <strong className="underline">{currentUser.email}</strong>.
                  </span>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="space-y-3">
              <button
                type="button"
                onClick={handleSaveDraft}
                disabled={saving}
                className="w-full py-3.5 rounded-xl text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 bg-gradient-primary shadow-md shadow-primary/25 hover:scale-[1.01] active:scale-95 transition-all disabled:opacity-60 cursor-pointer"
              >
                <span className="material-symbols-outlined text-lg">check_circle</span>
                <span>{saving ? 'Menyimpan...' : 'Simpan Jadwal ke Kalender Sekarang'}</span>
              </button>

              <button
                type="button"
                onClick={handleOpenTemplateForSchedule}
                disabled={saving}
                className="w-full py-3 rounded-xl text-primary font-bold text-xs hover:bg-primary/5 transition-colors border border-primary/25 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-base">palette</span>
                <span>+ Buka Template untuk Jadwal Ini</span>
              </button>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex justify-between items-center text-[11px] uppercase tracking-wider font-bold text-slate-400">
              <div className="flex items-center gap-1">
                <span className="material-symbols-outlined text-xs text-emerald-600">cloud_done</span>
                <span>Tersinkronisasi Otomatis</span>
              </div>
              <span>Canva Ready</span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
