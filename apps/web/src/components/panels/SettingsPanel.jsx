import { FaMusic, FaRotateLeft, FaVolumeHigh } from 'react-icons/fa6';
import { DEFAULT_AUDIO_SETTINGS } from '../../config/gameUi.js';

const percent = (value) => Math.round((value || 0) * 100);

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

export default function SettingsPanel({ audioSettings, onAudioSettingsChange, onResetAudioSettings }) {
  return (
    <div className="space-y-3" dir="rtl">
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
