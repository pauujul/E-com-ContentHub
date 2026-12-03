export const TEMPLATE_LINK_STORAGE_KEY = 'contenthub_template_link_context';
export const PENDING_TEMPLATE_STORAGE_KEY = 'contenthub_pending_template_for_calendar';

export const TEMPLATE_LINK_MODES = {
  ATTACH_EXISTING: 'attach-existing',
  CREATE_WITH_TEMPLATE: 'create-with-template',
};

export function savePendingTemplateForCalendar(tpl) {
  try {
    if (!tpl) return;
    sessionStorage.setItem(
      PENDING_TEMPLATE_STORAGE_KEY,
      JSON.stringify({
        template_id: tpl.id || tpl.template_id,
        template_title: tpl.title || tpl.template_title,
        canva_url: tpl.canva_url || tpl.canva_link || '',
        thumbnail_url: tpl.thumbnail_url || tpl.image || null,
        category: tpl.category || 'Promosi',
        format_ratio: tpl.format_ratio || '1:1',
      })
    );
  } catch (e) {
    console.warn('Gagal menyimpan template terpilih:', e);
  }
}

export function getPendingTemplateForCalendar() {
  try {
    const raw = sessionStorage.getItem(PENDING_TEMPLATE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

export function clearPendingTemplateForCalendar() {
  try {
    sessionStorage.removeItem(PENDING_TEMPLATE_STORAGE_KEY);
  } catch (e) {}
}

export function saveTemplateLinkContext(contextObj) {
  try {
    if (!contextObj) return;
    sessionStorage.setItem(TEMPLATE_LINK_STORAGE_KEY, JSON.stringify(contextObj));
  } catch (e) {
    console.warn('Gagal menyimpan konteks penautan template:', e);
  }
}

export function clearTemplateLinkContext() {
  try {
    sessionStorage.removeItem(TEMPLATE_LINK_STORAGE_KEY);
  } catch (e) {}
}

/**
 * Membaca konteks pemilihan template secara ketat hanya untuk 2 alur resmi:
 * - 'attach-existing' (Alur 1: dari Detail Agenda / Modal Kalender)
 * - 'create-with-template' (Alur 2: dari Form Pembuatan Jadwal Baru)
 * Jika user membuka /templates secara normal tanpa parameter mode / state,
 * konteks lama dibersihkan sehingga Mode Normal selalu bersih.
 */
export function readTemplateLinkContext(searchParams, locationState) {
  const modeFromQuery = searchParams?.get('mode');
  const scheduleIdFromQuery = searchParams?.get('scheduleId');
  const stateCtx = locationState?.templateLinkContext || null;

  const isOfficialModeQuery =
    modeFromQuery === TEMPLATE_LINK_MODES.ATTACH_EXISTING ||
    modeFromQuery === TEMPLATE_LINK_MODES.CREATE_WITH_TEMPLATE;

  if (stateCtx && (stateCtx.mode === TEMPLATE_LINK_MODES.ATTACH_EXISTING || stateCtx.mode === TEMPLATE_LINK_MODES.CREATE_WITH_TEMPLATE)) {
    saveTemplateLinkContext(stateCtx);
    return stateCtx;
  }

  if (!isOfficialModeQuery) {
    clearTemplateLinkContext();
    return null;
  }

  try {
    const raw = sessionStorage.getItem(TEMPLATE_LINK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.mode === modeFromQuery) {
        if (
          modeFromQuery === TEMPLATE_LINK_MODES.ATTACH_EXISTING &&
          scheduleIdFromQuery &&
          String(parsed.scheduleId) !== String(scheduleIdFromQuery)
        ) {
          return {
            mode: TEMPLATE_LINK_MODES.ATTACH_EXISTING,
            scheduleId: parseInt(scheduleIdFromQuery, 10),
            title: parsed.title || 'Agenda Konten',
            platform: parsed.platform || 'Instagram',
            scheduledAt: parsed.scheduledAt || null,
            returnTo: `/calendar/agenda/${scheduleIdFromQuery}`,
          };
        }
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Gagal membaca konteks penautan template:', e);
  }

  if (modeFromQuery === TEMPLATE_LINK_MODES.ATTACH_EXISTING && scheduleIdFromQuery) {
    return {
      mode: TEMPLATE_LINK_MODES.ATTACH_EXISTING,
      scheduleId: parseInt(scheduleIdFromQuery, 10),
      title: 'Agenda Konten Terjadwal',
      platform: 'Instagram',
      scheduledAt: null,
      returnTo: `/calendar/agenda/${scheduleIdFromQuery}`,
    };
  }

  return null;
}

export function getLocalTimezoneBadge() {
  const offsetMins = -new Date().getTimezoneOffset();
  if (offsetMins === 480) return 'WITA';
  if (offsetMins === 540) return 'WIT';
  return 'WIB';
}

export function formatScheduleBannerTime(scheduledAt, fallbackDate = '', fallbackTime = '') {
  const tz = getLocalTimezoneBadge();
  if (scheduledAt) {
    const d = new Date(scheduledAt);
    if (!isNaN(d.getTime())) {
      const dateStr = d.toLocaleDateString('id-ID', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
      const timeStr = d.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
      return `${dateStr} • ${timeStr} ${tz}`;
    }
  }
  if (fallbackDate) {
    const d = new Date(`${fallbackDate}T${fallbackTime || '19:00'}:00`);
    if (!isNaN(d.getTime())) {
      const dateStr = d.toLocaleDateString('id-ID', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
      return `${dateStr} • ${fallbackTime || '19:00'} ${tz}`;
    }
  }
  return 'Jadwal Terpilih';
}
