import { FALLBACK_LOG_REASONS, LOG_TONE_STYLES } from '../config/gameUi.js';

export const getFallbackLogReason = (tone = 'neutral') => FALLBACK_LOG_REASONS[tone] || 'رویداد';

export const getLogToneStyle = (tone) => LOG_TONE_STYLES[tone] || LOG_TONE_STYLES.neutral;

export const formatJalaliLogDate = (timestamp) => {
  const date = timestamp ? new Date(timestamp) : new Date();
  if (Number.isNaN(date.getTime())) return '—';

  try {
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  } catch {
    return date.toLocaleString('fa-IR');
  }
};
