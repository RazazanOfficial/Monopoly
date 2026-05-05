import { useEffect, useMemo, useRef, useState } from "react";
import { FaDollarSign } from "react-icons/fa6";
import {
  FaTimes,
  FaHome,
  FaHotel,
  FaTrain,
  FaMoneyBillWave,
  FaCoins,
  FaBuilding,
  FaQuestion,
  FaGift,
  FaCar,
  FaWater,
  FaLightbulb,
  FaGamepad,
  FaDoorClosed,
  FaPlay,
  FaGavel,
  FaShoppingCart,
  FaForward,
  FaHammer,
} from "react-icons/fa";
import "../styles/ModalTileInfo.css";

const formatMoney = (value) => {
  if (value === null || value === undefined) return "—";
  if (typeof value === "number") return `$${value}`;
  return String(value);
};

const tileTypeLabel = (tile) => {
  switch (tile?.type) {
    case "property":
      return "خیابان";
    case "railroad":
      return "ایستگاه راه‌آهن";
    case "utility":
      return "خدمات عمومی";
    case "chance":
      return "شانس";
    case "chest":
      return "صندوق";
    case "tax":
      return "مالیات";
    case "go":
      return "شروع";
    case "jail":
      return "زندان";
    case "freeParking":
      return "پارکینگ آزاد";
    case "goToJail":
      return "برو به زندان";
    case "bonus":
      return "پاداش";
    default:
      return "خانه";
  }
};

const getWatermarks = (tile) => {
  if (!tile) return [];

  if (tile.type === "property") return [FaHome, FaMoneyBillWave, FaHotel];
  if (tile.type === "railroad") return [FaTrain, FaTrain, FaTrain];
  if (tile.type === "utility") return [FaWater, FaLightbulb, FaCoins];
  if (tile.type === "chance") return [FaQuestion, FaQuestion, FaQuestion];
  if (tile.type === "chest") return [FaGift, FaGift, FaGift];
  if (tile.type === "tax") return [FaCoins, FaMoneyBillWave, FaBuilding];
  return [FaGamepad, FaHome, FaMoneyBillWave];
};

const getSpecialHint = (tile) => {
  const groupLabel = tile?.groupLabel;

  if (groupLabel === "شروع") {
    return "هر بار از این خانه رد شوی، پاداش عبور دریافت می‌کنی و دوباره نفس تازه می‌کنی.";
  }
  if (groupLabel === "فقط بازدید" || groupLabel === "زندان") {
    return "در اینجا خرید و فروش نداریم؛ این خانه فقط برای توقف اجباری و رهایی بعدی است.";
  }
  if (groupLabel === "پارکینگ") {
    return "یک خانه‌ی امن برای توقف است؛ اجاره‌ای ندارد و فقط نقش استراحت را بازی می‌کند.";
  }
  if (groupLabel === "برو به زندان") {
    return "با رسیدن به این خانه، مستقیم به زندان منتقل می‌شوی و باید از مسیر آزادی برگردی.";
  }
  if (tile?.type === "chance") {
    return "یک کارت اتفاقی که می‌تواند بازی را به‌نفع تو یا علیه تو بچرخاند.";
  }
  if (tile?.type === "chest") {
    return "کارت‌های داخل صندوق می‌توانند پاداش، جریمه یا اتفاق‌های خاص داشته باشند.";
  }
  if (tile?.type === "tax") {
    return "اینجا پرداخت انجام می‌شود و بخشی از سرمایه‌ات از گردش بازی خارج می‌شود.";
  }
  if (tile?.type === "bonus") {
    return "این خانه یک پاداش مستقیم به بازیکن می‌دهد و جریان نقدی او را تقویت می‌کند.";
  }
  return "این یک خانه‌ی ویژه است و جدول خرید/اجاره‌ی ملکی ندارد.";
};

export default function ModalTileInfo({ tile, isOpen, onClose, originRect, boardRect, mode = 'info', subtitle = null, note = null, footer = null, actions = [] }) {
  const [animate, setAnimate] = useState(false);
  const closeTimerRef = useRef(null);
  const rafRef = useRef(null);

  const boardCenter = useMemo(() => {
    const fallbackX = typeof window !== "undefined" ? window.innerWidth / 2 : 0;
    const fallbackY = typeof window !== "undefined" ? window.innerHeight / 2 : 0;
    if (!boardRect) return { x: fallbackX, y: fallbackY };
    return {
      x: boardRect.left + boardRect.width / 2,
      y: boardRect.top + boardRect.height / 2,
    };
  }, [boardRect]);

  const startOffset = useMemo(() => {
    if (!originRect) return { x: 0, y: 0 };
    const tileCenterX = originRect.left + originRect.width / 2;
    const tileCenterY = originRect.top + originRect.height / 2;
    return {
      x: tileCenterX - boardCenter.x,
      y: tileCenterY - boardCenter.y,
    };
  }, [originRect, boardCenter]);

  useEffect(() => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (isOpen && originRect) {
      setAnimate(false);
      rafRef.current = window.requestAnimationFrame(() => setAnimate(true));
      return () => {
        if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      };
    }

    if (isOpen) {
      setAnimate(true);
      return undefined;
    }

    setAnimate(false);
  }, [isOpen, originRect, tile]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const isPendingMode = mode === 'pending';

  const handleClose = () => {
    if (isPendingMode || !isOpen) return;
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    setAnimate(false);
    closeTimerRef.current = window.setTimeout(() => {
      onClose?.();
      closeTimerRef.current = null;
    }, 240);
  };

  const specialRows = useMemo(() => {
    if (!tile) return [];

    if (tile.type === "property") {
      const rents = tile.rentTable || [];
      return {
        rentRows: [
          { label: "اجاره پایه", value: rents[0], icon: FaMoneyBillWave },
          { label: "اجاره با ست", value: rents[0] ? rents[0] * 2 : null, icon: FaCoins },
          { label: "1 خانه", value: rents[1], icon: FaHome },
          { label: "2 خانه", value: rents[2], icon: FaHome },
          { label: "3 خانه", value: rents[3], icon: FaHome },
          { label: "هتل", value: rents[4], icon: FaHotel },
        ],
        profitRows: [
          { label: "سود هر خانه", value: tile.houseProfit, icon: FaCoins },
          { label: "سود هر هتل", value: tile.hotelProfit, icon: FaHotel },
        ],
      };
    }

    if (tile.type === "railroad") {
      return [
        { label: "۱ ایستگاه", value: 25, icon: FaTrain },
        { label: "۲ ایستگاه", value: 50, icon: FaTrain },
        { label: "۳ ایستگاه", value: 100, icon: FaTrain },
        { label: "۴ ایستگاه", value: 200, icon: FaTrain },
      ];
    }

    if (tile.type === "utility") {
      return [
        { label: "۱ شرکت خدماتی", value: "۴× عدد تاس", icon: FaWater },
        { label: "۲ شرکت خدماتی", value: "۱۰× عدد تاس", icon: FaLightbulb },
      ];
    }

    return [];
  }, [tile]);

  const watermarks = useMemo(() => getWatermarks(tile), [tile]);
  const specialHint = useMemo(() => getSpecialHint(tile), [tile]);
  const actionIcons = {
    buy: FaShoppingCart,
    auction: FaHammer,
    skip: FaForward,
  };

  if (!isOpen && !animate && !originRect) return null;

  const accentBg = tile?.style?.bg || "bg-white";
  const accentText = tile?.style?.text || "text-slate-900";
  const accentBorder = tile?.style?.border || "border-slate-800";
  const showPriceBox = tile?.type === "property" || tile?.type === "railroad" || tile?.type === "utility";

  return (
    <div
      dir="rtl"
      className={`tile-modal-overlay ${(isOpen || animate) ? "visible" : ""}`}
      onClick={handleClose}
      style={{ pointerEvents: isOpen ? "auto" : "none" }}
    >
      <div
        className="tile-modal-anchor"
        style={{
          left: `${boardCenter.x}px`,
          top: `${boardCenter.y}px`,
        }}
      >
        <div
          className={`tile-modal-card ${animate ? "open" : "close"} ${accentBg} ${accentText} ${accentBorder}`}
          onClick={(e) => e.stopPropagation()}
          style={{
            "--start-x": `${startOffset.x}px`,
            "--start-y": `${startOffset.y}px`,
          }}
        >
          <div className="tile-modal-card__grain" />

          <div className="tile-modal-card__watermarks" aria-hidden="true">
            {watermarks.map((WatermarkIcon, index) => {
              const positions = ["tile-modal-card__watermark--top", "tile-modal-card__watermark--middle", "tile-modal-card__watermark--bottom"];
              return (
                <div key={index} className={`tile-modal-card__watermark ${positions[index]} ${accentText}`}>
                  <WatermarkIcon />
                </div>
              );
            })}
          </div>

          {!isPendingMode ? (
            <button className="tile-modal-close cursor-pointer" onClick={handleClose} aria-label="بستن مودال">
              <FaTimes />
            </button>
          ) : null}

          <div className={`tile-modal-content ${isPendingMode ? 'tile-modal-content--compact' : ''}`}>
            <div className={`tile-modal-header ${accentBorder}`}>
              <div className="tile-modal-header__title-wrap">
                <h2 className="tile-modal-title">{tile?.name}</h2>
                <div className="tile-modal-subtitle">{subtitle || tileTypeLabel(tile)}</div>
              </div>
            </div>

            {showPriceBox && (
              <div className="tile-modal-pricebox">
                <span className="tile-modal-pricebox__watermark" aria-hidden="true"><FaDollarSign /></span>
                <span className="tile-modal-pricebox__label">قیمت خرید</span>
                <span className="tile-modal-pricebox__value">{formatMoney(tile?.price)}</span>
              </div>
            )}

            {tile?.type === "property" && (
              <div className={`tile-modal-section ${isPendingMode ? 'tile-modal-section--compact' : ''}`}>
                <div className="tile-modal-section__title">جدول اجاره و درآمد</div>
                <div className={`tile-modal-rentlist tile-modal-rentlist--property ${isPendingMode ? 'tile-modal-rentlist--compact' : ''}`}>
                  {specialRows.rentRows.map((row) => {
                    const Icon = row.icon;
                    return (
                      <div key={row.label} className={`tile-modal-rentrow ${isPendingMode ? 'tile-modal-rentrow--compact' : ''} ${accentBorder}`}>
                        <div className="tile-modal-rentrow__left">
                          <span className={`tile-modal-rentrow__icon ${accentText}`}>
                            <Icon />
                          </span>
                          <span className="tile-modal-rentrow__label">{row.label}</span>
                        </div>
                        <span className="tile-modal-rentrow__value">{formatMoney(row.value)}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="tile-modal-divider tile-modal-divider--full">
                  <span>درآمد مالک</span>
                </div>
                <div className="tile-modal-rentlist tile-modal-rentlist--profits">
                  {specialRows.profitRows.map((row) => {
                    const Icon = row.icon;
                    return (
                      <div key={row.label} className={`tile-modal-rentrow ${isPendingMode ? 'tile-modal-rentrow--compact' : ''} ${accentBorder}`}>
                        <div className="tile-modal-rentrow__left">
                          <span className={`tile-modal-rentrow__icon ${accentText}`}>
                            <Icon />
                          </span>
                          <span className="tile-modal-rentrow__label">{row.label}</span>
                        </div>
                        <span className="tile-modal-rentrow__value">{formatMoney(row.value)}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="tile-modal-note">{note || 'ساخت‌وساز روی ملک، اجاره را مرحله‌به‌مرحله بیشتر می‌کند و اگر روی ملک توسعه‌یافتهٔ خودت فرود بیایی، سود ساخت را از بانک می‌گیری.'}</div>
              </div>
            )}

            {tile?.type === "railroad" && (
              <div className="tile-modal-section">
                <div className="tile-modal-section__title">اجاره بر اساس تعداد ایستگاه‌های مالکیت</div>
                <div className="tile-modal-rentlist">
                  {specialRows.map((row) => {
                    const Icon = row.icon;
                    return (
                      <div key={row.label} className={`tile-modal-rentrow ${isPendingMode ? 'tile-modal-rentrow--compact' : ''} ${accentBorder}`}>
                        <div className="tile-modal-rentrow__left">
                          <span className={`tile-modal-rentrow__icon ${accentText}`}>
                            <Icon />
                          </span>
                          <span className="tile-modal-rentrow__label">{row.label}</span>
                        </div>
                        <span className="tile-modal-rentrow__value">{formatMoney(row.value)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {tile?.type === "utility" && (
              <div className="tile-modal-section">
                <div className="tile-modal-section__title">اجاره خدمات عمومی</div>
                <div className="tile-modal-rentlist">
                  {specialRows.map((row) => {
                    const Icon = row.icon;
                    return (
                      <div key={row.label} className={`tile-modal-rentrow ${isPendingMode ? 'tile-modal-rentrow--compact' : ''} ${accentBorder}`}>
                        <div className="tile-modal-rentrow__left">
                          <span className={`tile-modal-rentrow__icon ${accentText}`}>
                            <Icon />
                          </span>
                          <span className="tile-modal-rentrow__label">{row.label}</span>
                        </div>
                        <span className="tile-modal-rentrow__value">{formatMoney(row.value)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {(["chance", "chest", "tax", "go", "jail", "freeParking", "goToJail", "bonus"].includes(tile?.type)) && (
              <div className="tile-modal-section">
                <div className="tile-modal-section__title">راهنمای خانه</div>
                <div className="tile-modal-specialcard">
                  <div className="tile-modal-specialcard__iconWrap">
                    {["go", "jail", "freeParking", "goToJail"].includes(tile?.type) ? (
                      tile?.type === "jail" ? <FaDoorClosed /> : tile?.type === "goToJail" ? <FaGavel /> : tile?.type === "go" ? <FaPlay /> : <FaCar />
                    ) : (
                      tile?.bgIcon
                    )}
                  </div>
                  <div className="tile-modal-specialcard__text">{specialHint}</div>
                </div>
              </div>
            )}
            {footer}

            {actions.length ? (
              <div className="tile-modal-actions">
                {actions.map((action) => {
                  const ActionIcon = actionIcons[action.key] || FaCoins;
                  const isDisabled = Boolean(action.disabled);
                  return (
                    <button key={action.key || action.label} type="button" onClick={isDisabled ? undefined : action.onClick} disabled={isDisabled} aria-disabled={isDisabled} className={`tile-modal-action-btn tile-modal-action-btn--${action.variant || 'neutral'}`}>
                      <span className="tile-modal-action-btn__watermark" aria-hidden="true"><ActionIcon /></span>
                      <span className="tile-modal-action-btn__mainIcon" aria-hidden="true"><ActionIcon /></span>
                      <span className="tile-modal-action-btn__label">{action.label}</span>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
