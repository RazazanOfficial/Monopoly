import { FaMusic, FaPlugCircleBolt, FaRotateLeft, FaSignal, FaVolumeHigh, FaWifi } from 'react-icons/fa6';
import { DEFAULT_AUDIO_SETTINGS } from '../../config/gameUi.js';

const percent = (value) => Math.round((value || 0) * 100);

const socketStatusLabels = {
  idle: 'آماده تست',
  connecting: 'در حال اتصال',
  connected: 'متصل',
  disconnected: 'قطع',
  error: 'خطا',
};

function VolumeSlider({ title, description, value, onChange, disabled = false, icon }) {
  return (
    <div className={`rounded-[22px] border px-3 py-3 ${disabled ? 'border-dashed border-[#d4b390] bg-[#efe0cd]/55 opacity-75' : 'border-[#d1af8c] bg-white/38'}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-sm font-black text-[#5a3d2b]">{icon}{title}</div>
          <div className="mt-1 text-[11px] font-bold leading-5 text-[#8b6b51]">{description}</div>
        </div>
        <span className="shrink-0 rounded-full bg-black/80 px-3 py-1 text-[11px] font-black text-slate-100">{percent(value)}٪</span>
      </div>

      <input
        type="range"
        min="0"
        max="1"
        step="0.05"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
        className={`mt-3 h-2 w-full accent-[#8f6a47] ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
        aria-label={title}
      />
    </div>
  );
}

function SocketStatusPanel({ socketStatus }) {
  const isConnected = socketStatus?.isConnected;
  const statusTone = isConnected
    ? 'border-emerald-500/40 bg-emerald-50/70 text-emerald-800'
    : socketStatus?.status === 'error'
      ? 'border-rose-500/40 bg-rose-50/70 text-rose-800'
      : 'border-[#d1af8c] bg-white/38 text-[#6b503a]';

  return (
    <section className="overflow-hidden rounded-[24px] border border-[#d1af8c] bg-[linear-gradient(180deg,#fbf6ee_0%,#f0e0ca_100%)] text-[#6b503a] shadow-[0_10px_24px_rgba(95,67,43,0.1)]">
      <div className="flex items-center justify-between gap-3 border-b border-[#d8b895] bg-white/30 px-4 py-3">
        <div>
          <div className="flex items-center gap-2 text-sm font-black text-[#5a3d2b]"><FaPlugCircleBolt /> اتصال آنلاین</div>
          <div className="mt-1 text-[11px] font-bold leading-5 text-[#8b6b51]">فقط تست پایه Socket.IO؛ هنوز منطق بازی آنلاین نشده.</div>
        </div>
        <span className={`rounded-full border px-3 py-1 text-[11px] font-black ${statusTone}`}>{socketStatusLabels[socketStatus?.status] || 'نامشخص'}</span>
      </div>

      <div className="space-y-3 p-4">
        <div className="rounded-[20px] border border-[#d1af8c] bg-white/35 p-3 text-[11px] font-bold leading-6 text-[#7a5a42]">
          <div className="flex items-center justify-between gap-3">
            <span>آدرس سرور</span>
            <span dir="ltr" className="rounded-full bg-black/75 px-2.5 py-1 font-mono text-[10px] text-slate-100">{socketStatus?.serverUrl}</span>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <span className="rounded-2xl bg-[#efe0cd]/70 px-2 py-1">Socket ID: {socketStatus?.socketId || '—'}</span>
            <span className="rounded-2xl bg-[#efe0cd]/70 px-2 py-1">Latency: {socketStatus?.latencyMs ? `${socketStatus.latencyMs}ms` : '—'}</span>
          </div>
          {socketStatus?.error && <div className="mt-2 rounded-2xl border border-rose-300 bg-rose-50 px-3 py-2 text-rose-700">{socketStatus.error}</div>}
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={socketStatus?.connect}
            disabled={isConnected || socketStatus?.status === 'connecting'}
            className="flex items-center justify-center gap-1 rounded-[16px] border border-[#d1af8c] bg-[#fff6e8]/80 px-3 py-2 text-[11px] font-black text-[#6b4c34] transition disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FaWifi /> اتصال
          </button>
          <button
            type="button"
            onClick={socketStatus?.ping}
            disabled={!isConnected}
            className="flex items-center justify-center gap-1 rounded-[16px] border border-[#d1af8c] bg-[#fff6e8]/80 px-3 py-2 text-[11px] font-black text-[#6b4c34] transition disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FaSignal /> Ping
          </button>
          <button
            type="button"
            onClick={socketStatus?.disconnect}
            disabled={!isConnected}
            className="rounded-[16px] border border-[#d1af8c] bg-[#fff6e8]/80 px-3 py-2 text-[11px] font-black text-[#6b4c34] transition disabled:cursor-not-allowed disabled:opacity-50"
          >
            قطع
          </button>
        </div>
      </div>
    </section>
  );
}

export default function SettingsPanel({ audioSettings, onAudioSettingsChange, onResetAudioSettings, socketStatus }) {
  return (
    <div className="space-y-3" dir="rtl">
      <SocketStatusPanel socketStatus={socketStatus} />

      <section className="overflow-hidden rounded-[24px] border border-[#d1af8c] bg-[linear-gradient(180deg,#fbf6ee_0%,#f0e0ca_100%)] text-[#6b503a] shadow-[0_10px_24px_rgba(95,67,43,0.1)]">
        <div className="flex items-center justify-between gap-3 border-b border-[#d8b895] bg-white/30 px-4 py-3">
          <div>
            <div className="text-sm font-black text-[#5a3d2b]">تنظیمات صدا</div>
          </div>
          <span className="rounded-full bg-black/80 px-3 py-1 text-[11px] font-black text-slate-200">صدا</span>
        </div>

        <div className="space-y-3 p-4">
          <VolumeSlider
            title="صدای رابط کاربری"
            value={audioSettings.sfxVolume}
            onChange={(sfxVolume) => onAudioSettingsChange({ sfxVolume })}
            icon={<FaVolumeHigh />}
          />

          <VolumeSlider
            title="موسیقی پس‌زمینه"
            value={audioSettings.musicVolume}
            onChange={(musicVolume) => onAudioSettingsChange({ musicVolume })}
            disabled
            icon={<FaMusic />}
          />

          <button
            type="button"
            onClick={onResetAudioSettings}
            className="flex w-full items-center justify-center gap-2 rounded-[18px] border border-[#d1af8c] bg-[linear-gradient(180deg,#f7eadb_0%,#e8d0b4_100%)] px-4 py-3 text-xs font-black text-[#6b4c34] transition active:scale-[0.99]"
          >
            <FaRotateLeft /> بازگشت تنظیمات صدا به حالت پیش‌فرض
          </button>
        </div>
      </section>
    </div>
  );
}
