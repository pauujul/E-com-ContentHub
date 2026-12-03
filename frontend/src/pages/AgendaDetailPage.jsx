import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useParams, useLocation, useSearchParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  TEMPLATE_LINK_MODES,
  saveTemplateLinkContext,
  getLocalTimezoneBadge,
} from '../utils/templateLinkContext';

export default function AgendaDetailPage() {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const { id: focusIdParam } = useParams();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState(() => (focusIdParam ? 'All' : 'Upcoming')); // 'All' | 'Today' | 'Upcoming' | 'Past'
  const [copiedId, setCopiedId] = useState(null);
  const [feedbackMsg, setFeedbackMsg] = useState(
    () => location.state?.toastMessage || (searchParams.get('attached') === '1' ? 'Template Canva berhasil ditautkan ke jadwal!' : '')
  );

  const tzLabel = getLocalTimezoneBadge();

  const loadPosts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getPosts({ user_id: currentUser?.id });
      if (res.success && res.data) {
        setPosts(res.data);
      }
    } catch (err) {
      console.error('Error loading agenda items:', err);
    } finally {
      setLoading(false);
    }
  }, [currentUser?.id]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts, location.key]);

  useEffect(() => {
    if (location.state?.toastMessage) {
      setFeedbackMsg(location.state.toastMessage);
    }
  }, [location.state?.toastMessage]);

  useEffect(() => {
    if (focusIdParam) {
      setFilter('All');
    }
  }, [focusIdParam]);

  useEffect(() => {
    const handleRefresh = () => loadPosts();
    window.addEventListener('contenthub:schedule-updated', handleRefresh);
    return () => window.removeEventListener('contenthub:schedule-updated', handleRefresh);
  }, [loadPosts]);

  const handleCopyCaption = (item) => {
    if (!item.caption) return;
    navigator.clipboard.writeText(item.caption);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleDeletePost = async (id, title) => {
    if (!window.confirm(`Hapus agenda '${title}' dari kalender?`)) return;

    try {
      const res = await api.deletePost(id);
      if (res.success) {
        setFeedbackMsg(`Agenda '${title}' berhasil dihapus.`);
        setTimeout(() => setFeedbackMsg(''), 3000);
        loadPosts();
      }
    } catch (err) {
      console.error('Gagal menghapus agenda:', err);
    }
  };

  // ALUR 1: Dari Detail Agenda (jadwal tanpa template) -> Template Library mode 'attach-existing'
  const handleAttachTemplateClick = (item) => {
    const contextPayload = {
      mode: TEMPLATE_LINK_MODES.ATTACH_EXISTING,
      scheduleId: item.id,
      title: item.judul,
      platform: item.platform,
      scheduledAt: item.scheduled_at,
      returnTo: `/calendar/agenda/${item.id}`,
    };
    saveTemplateLinkContext(contextPayload);
    navigate(`/templates?mode=attach-existing&scheduleId=${item.id}`, {
      state: { templateLinkContext: contextPayload },
    });
  };

  // Filter posts based on target date vs now (or focused :id)
  const now = new Date();
  const filteredPosts = posts.filter((p) => {
    if (focusIdParam && String(p.id) === String(focusIdParam) && filter === 'All') {
      return true;
    }
    const pDate = new Date(p.scheduled_at);
    if (filter === 'All') {
      return true;
    } else if (filter === 'Today') {
      return (
        pDate.getDate() === now.getDate() &&
        pDate.getMonth() === now.getMonth() &&
        pDate.getFullYear() === now.getFullYear()
      );
    } else if (filter === 'Upcoming') {
      return pDate >= now || p.status === 'Scheduled' || p.stage === 'scheduled';
    } else {
      return pDate < now && p.status === 'Published';
    }
  });

  // Jika sedang membuka URL /calendar/agenda/:id, prioritaskan kartu agenda tersebut di urutan paling atas
  const orderedPosts = focusIdParam
    ? [...filteredPosts].sort((a, b) => {
        if (String(a.id) === String(focusIdParam)) return -1;
        if (String(b.id) === String(focusIdParam)) return 1;
        return 0;
      })
    : filteredPosts;

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <Navbar />
      <Sidebar />

      <main className="ml-0 md:ml-64 p-6 sm:p-8 pt-6 min-h-screen">
        <div className="max-w-6xl mx-auto space-y-8">
          {/* Header */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 pb-4 border-b border-outline-variant/15">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Link to="/calendar" className="text-xs font-bold text-slate-500 hover:text-primary flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm">arrow_back</span> Kembali ke Kalender
                </Link>
                <span className="text-xs text-outline">• Tersinkronisasi Otomatis</span>
              </div>
              <h1 className="text-3xl font-extrabold text-on-surface">Detail Agenda Terjadwal</h1>
              <p className="text-sm text-on-surface-variant mt-1">
                Kelola copywriting caption, tautkan aset visual Canva, dan pantau waktu tayang postingan Anda.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/calendar/pick-date"
                className="px-5 py-2 bg-gradient-primary text-white rounded-xl text-xs font-bold shadow-md flex items-center gap-1.5 hover:scale-105 active:scale-95 transition-all"
              >
                <span className="material-symbols-outlined text-base">add</span>
                <span>Buat Agenda Baru</span>
              </Link>

              <div className="flex gap-1.5 p-1 bg-surface-container-low rounded-2xl border border-outline-variant/15">
                {['All', 'Upcoming', 'Today', 'Past'].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setFilter(tab)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      filter === tab ? 'bg-white shadow-xs text-primary' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {tab === 'All' ? 'Semua' : tab === 'Today' ? 'Hari Ini' : tab === 'Upcoming' ? 'Akan Datang' : 'Selesai'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {feedbackMsg && (
            <div className="p-4 bg-emerald-50 text-emerald-800 rounded-2xl text-xs font-bold border border-emerald-200 flex items-center justify-between gap-2 shadow-xs">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-base text-emerald-600">check_circle</span>
                <span>{feedbackMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => setFeedbackMsg('')}
                className="p-1 text-emerald-700 hover:bg-emerald-100 rounded-lg cursor-pointer"
                aria-label="Tutup notifikasi"
              >
                <span className="material-symbols-outlined text-sm">close</span>
              </button>
            </div>
          )}

          {/* Agenda Cards List */}
          {loading ? (
            <div className="text-center py-24">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-primary border-t-transparent"></div>
              <p className="mt-3 text-xs font-bold text-slate-400">Loading...</p>
            </div>
          ) : orderedPosts.length === 0 ? (
            <div className="text-center py-20 bg-white rounded-3xl border border-slate-200 p-8 space-y-3">
              <span className="material-symbols-outlined text-4xl text-slate-300">event_busy</span>
              <p className="text-sm font-bold text-slate-600">Tidak ada agenda pada tab ini.</p>
              <Link
                to="/calendar/pick-date"
                className="inline-block px-4 py-2 bg-primary text-white rounded-xl text-xs font-bold"
              >
                Jadwalkan Sekarang
              </Link>
            </div>
          ) : (
            <div className="space-y-6">
              {orderedPosts.map((item) => {
                const canvaUrl = item.canva_url || item.template_url || '';
                const hasTemplate = Boolean(canvaUrl || item.template_id);
                const templateLabel = item.template_title || item.template_name || null;
                const isFocused = focusIdParam && String(item.id) === String(focusIdParam);

                return (
                  <div
                    key={item.id}
                    className={`bg-white rounded-3xl overflow-hidden shadow-sm border transition-all flex flex-col md:flex-row ${
                      isFocused
                        ? 'border-primary ring-2 ring-primary/25 shadow-md'
                        : 'border-outline-variant/15 hover:shadow-md'
                    }`}
                  >
                    {/* Thumbnail */}
                    <div className="md:w-56 h-48 md:h-auto overflow-hidden relative flex-shrink-0 bg-slate-100 flex items-center justify-center">
                      {item.thumbnail_url ? (
                        <img alt={item.judul} className="w-full h-full object-cover" src={item.thumbnail_url} />
                      ) : (
                        <div className="text-center p-4 text-slate-300">
                          <span className="material-symbols-outlined text-4xl">
                            {hasTemplate ? 'design_services' : 'image'}
                          </span>
                          <p className="text-[10px] font-bold mt-1 text-slate-400">
                            {hasTemplate ? 'Template Terhubung' : 'Belum Ada Template'}
                          </p>
                        </div>
                      )}
                      <div className="absolute top-3 left-3 bg-white/90 backdrop-blur-md px-2.5 py-1 rounded-full text-[10px] font-extrabold text-primary shadow-xs">
                        {item.platform}
                      </div>
                    </div>

                    {/* Body Content */}
                    <div className="p-6 md:p-8 flex-1 flex flex-col justify-between space-y-4">
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
                              {item.category || 'Konten'}
                            </span>
                            <span className="text-xs font-bold text-slate-400">
                              Tahap: <strong className="text-slate-700">{item.stage}</strong>
                            </span>
                            {hasTemplate && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-cyan-50 text-cyan-800 border border-cyan-200">
                                <span className="material-symbols-outlined text-xs">palette</span>
                                {templateLabel ? `Template: ${templateLabel}` : 'Canva Terhubung'}
                              </span>
                            )}
                          </div>

                          <span className="text-xs font-bold text-slate-600 bg-slate-100 px-3 py-1 rounded-full flex items-center gap-1">
                            <span className="material-symbols-outlined text-sm">schedule</span>
                            {new Date(item.scheduled_at).toLocaleString('id-ID', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })}{' '}
                            {tzLabel}
                          </span>
                        </div>

                        <h3 className="text-xl font-extrabold text-slate-800 leading-snug">{item.judul}</h3>

                        {item.caption && (
                          <div className="mt-3 p-3.5 bg-slate-50 rounded-2xl border border-slate-200/60 text-xs text-slate-700 leading-relaxed relative group">
                            <p className="whitespace-pre-line">{item.caption}</p>
                            <button
                              type="button"
                              onClick={() => handleCopyCaption(item)}
                              className="mt-2 text-primary font-bold hover:underline flex items-center gap-1 text-[11px] cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-xs">
                                {copiedId === item.id ? 'check' : 'content_copy'}
                              </span>
                              {copiedId === item.id ? 'Caption Berhasil Disalin!' : 'Salin Caption'}
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => navigate(`/calendar/edit-schedule?id=${item.id}`)}
                            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-sm">edit</span>
                            Edit Jadwal
                          </button>

                          {hasTemplate ? (
                            canvaUrl ? (
                              <a
                                href={canvaUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-4 py-2 bg-cyan-50 hover:bg-cyan-100 text-cyan-800 border border-cyan-200 rounded-xl text-xs font-extrabold transition-colors flex items-center gap-1.5 shadow-2xs"
                              >
                                <span className="material-symbols-outlined text-sm">open_in_new</span>
                                Buka di Canva
                              </a>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleAttachTemplateClick(item)}
                                className="px-4 py-2 bg-cyan-50 hover:bg-cyan-100 text-cyan-800 border border-cyan-200 rounded-xl text-xs font-extrabold transition-colors flex items-center gap-1.5 cursor-pointer"
                              >
                                <span className="material-symbols-outlined text-sm">draw</span>
                                Buka di Canva
                              </button>
                            )
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleAttachTemplateClick(item)}
                              className="px-4 py-2 bg-gradient-primary text-white hover:opacity-95 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 shadow-sm shadow-primary/20 cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-sm">add_photo_alternate</span>
                              Tambahkan Template
                            </button>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDeletePost(item.id, item.judul)}
                          className="text-red-500 hover:text-red-700 text-xs font-bold flex items-center gap-1 p-2 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-sm">delete</span>
                          Hapus Agenda
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
