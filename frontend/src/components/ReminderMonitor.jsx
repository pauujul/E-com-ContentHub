import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

/**
 * Monitor Pengingat Jadwal Konten Real-Time di sisi Workspace.
 * Menjaga pengiriman email pengingat & alert aplikasi berjalan tepat pada waktunya
 * (presisi detik saat jadwal jatuh tempo maupun H-30 menit).
 */
export default function ReminderMonitor() {
  const { currentUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [alerts, setAlerts] = useState([]);
  const timersRef = useRef([]);
  const shownKeysRef = useRef(new Set());
  const clockOffsetMsRef = useRef(0);

  const clearScheduledTimers = () => {
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current = [];
  };

  const triggerCheck = useCallback(
    async (force = false) => {
      if (!currentUser?.id) return null;
      try {
        const res = await api.checkReminders(currentUser.id, force);
        if (res?.timestamp) {
          const serverMs = new Date(res.timestamp).getTime();
          if (!isNaN(serverMs)) {
            clockOffsetMsRef.current = serverMs - Date.now();
          }
        }
        if (res?.success && Array.isArray(res.due_for_user) && res.due_for_user.length > 0) {
          const freshAlerts = [];
          for (const item of res.due_for_user) {
            const key = `${item.id}:${item.reminder_type}`;
            if (!shownKeysRef.current.has(key)) {
              shownKeysRef.current.add(key);
              freshAlerts.push({ ...item, _key: key });
            }
          }
          if (freshAlerts.length > 0) {
            setAlerts((prev) => [...freshAlerts, ...prev].slice(0, 3));
          }
        }
        return res;
      } catch (err) {
        // Diamkan error jaringan sementara agar tidak mengganggu navigasi pengguna
        return null;
      }
    },
    [currentUser?.id]
  );

  const syncTimers = useCallback(async () => {
    clearScheduledTimers();
    if (!currentUser?.id) return;

    try {
      const res = await api.getPosts({ user_id: currentUser.id });
      const posts = res?.success && Array.isArray(res.data) ? res.data : [];
      const effectiveNow = Date.now() + clockOffsetMsRef.current;
      const maxHorizon = 2 * 60 * 60 * 1000; // 2 jam ke depan

      let hasImmediateDue = false;

      for (const p of posts) {
        if (!p.scheduled_at || p.status === 'Cancelled') continue;
        const targetMs = new Date(p.scheduled_at).getTime();
        if (isNaN(targetMs)) continue;

        // Jika ada agenda baru saja jatuh tempo dalam 2 jam terakhir dan belum ternotifikasi
        if (!p.notification_sent && targetMs <= effectiveNow && effectiveNow - targetMs <= maxHorizon) {
          hasImmediateDue = true;
        }

        // Pasang timer presisi detik selaras jam server untuk Due Reminder (targetMs + 1.5 detik)
        if (!p.notification_sent && targetMs > effectiveNow && targetMs - effectiveNow <= maxHorizon) {
          const delayDue = Math.max(500, targetMs - effectiveNow + 1500);
          const tDue = setTimeout(async () => {
            const checkRes = await triggerCheck(true);
            // Jika jam sempat selisih beberapa detik dengan server, coba ulang 4 detik kemudian
            if (!checkRes?.due_for_user?.length) {
              const retryTimer = setTimeout(() => {
                triggerCheck(true).then(() => syncTimers());
              }, 4000);
              timersRef.current.push(retryTimer);
            } else {
              syncTimers();
            }
          }, delayDue);
          timersRef.current.push(tDue);
        }

        // Pasang timer presisi untuk Pre-Reminder H-30 menit
        const preMs = targetMs - 30 * 60 * 1000;
        if (!p.pre_reminder_sent && !p.notification_sent && preMs > effectiveNow && preMs - effectiveNow <= maxHorizon) {
          const delayPre = Math.max(500, preMs - effectiveNow + 1500);
          const tPre = setTimeout(() => {
            triggerCheck(true);
          }, delayPre);
          timersRef.current.push(tPre);
        }
      }

      if (hasImmediateDue) {
        triggerCheck(true);
      }
    } catch (err) {
      // Abaikan jika gagal memuat daftar post sementara
    }
  }, [currentUser?.id, triggerCheck]);

  useEffect(() => {
    if (!currentUser?.id) {
      clearScheduledTimers();
      setAlerts([]);
      return;
    }

    triggerCheck(false).then(() => {
      syncTimers();
    });

    const intervalId = setInterval(() => {
      triggerCheck(false);
    }, 30000);

    const handleScheduleUpdated = () => {
      triggerCheck(false).then(() => syncTimers());
    };

    const handleVisibilityOrFocus = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      triggerCheck(true).then(() => syncTimers());
    };

    window.addEventListener('contenthub:schedule-updated', handleScheduleUpdated);
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      clearInterval(intervalId);
      clearScheduledTimers();
      window.removeEventListener('contenthub:schedule-updated', handleScheduleUpdated);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [currentUser?.id, location.pathname, syncTimers, triggerCheck]);

  if (!currentUser || alerts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-[60] flex flex-col gap-3 max-w-sm w-full px-4 sm:px-0 pointer-events-none">
      {alerts.map((alertItem) => {
        const isPre = alertItem.reminder_type === 'pre_reminder';
        return (
          <div
            key={alertItem._key}
            className="pointer-events-auto bg-white rounded-2xl shadow-2xl border border-slate-200 p-4 flex items-start gap-3 animate-in slide-in-from-bottom-4 duration-300"
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                isPre ? 'bg-amber-100 text-amber-700' : 'bg-primary/10 text-primary'
              }`}
            >
              <span className="material-symbols-outlined text-xl">
                {isPre ? 'hourglass_top' : 'notifications_active'}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-[10px] font-extrabold uppercase tracking-wider ${
                    isPre ? 'text-amber-700' : 'text-primary'
                  }`}
                >
                  {isPre ? 'Pengingat 30 Menit Lagi' : 'Waktunya Posting Konten!'}
                </span>
                <button
                  type="button"
                  onClick={() => setAlerts((prev) => prev.filter((a) => a._key !== alertItem._key))}
                  className="text-slate-400 hover:text-slate-700"
                  aria-label="Tutup pengingat"
                >
                  <span className="material-symbols-outlined text-base">close</span>
                </button>
              </div>
              <p className="text-xs font-extrabold text-slate-900 truncate mt-0.5">{alertItem.title}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {alertItem.platform} •{' '}
                {new Date(alertItem.start_time).toLocaleTimeString('id-ID', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
                {' — Pengingat juga dikirim ke email Anda.'}
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAlerts((prev) => prev.filter((a) => a._key !== alertItem._key));
                    navigate('/calendar');
                  }}
                  className="px-3 py-1.5 bg-primary text-white rounded-lg text-[11px] font-bold hover:bg-primary/90 transition-colors cursor-pointer"
                >
                  Buka Kalender
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
