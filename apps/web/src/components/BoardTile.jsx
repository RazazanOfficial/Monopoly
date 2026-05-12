import { FaBookmark, FaBuilding, FaHouse } from 'react-icons/fa6';
import { getTokenTheme } from '../game/tokens.js';
import { getTilePosition } from './constants';

const COMPACT_TILE_LABELS = {
  'صندوق\nاعلانات': 'صندوق',
  'سود\nسهام': 'سود سهام',
  'ایستگاه\nردینگ': 'ردینگ',
  'ایستگاه\nپنسیلوانیا': 'پنسیلوانیا',
  'ایستگاه\nبی اند او': 'بی‌اند‌او',
  'ایستگاه\nشورت‌لاین': 'شورت‌لاین',
  'شرکت\nبرق': 'برق',
  'سازمان\nآب': 'آب',
  'کارولینای\nشمالی': 'کارولینا',
  'مالیات\nبر درآمد': 'مالیات',
};

function getDisplayName(tile, isCompact) {
  if (!isCompact) return tile.name;
  return COMPACT_TILE_LABELS[tile.name] || tile.name;
}

function PlayerCoin({ src, size, extraClass = '', zIndex = 'z-10' }) {
  return (
    <div
      className={`relative rounded-full ${size} ${extraClass} ${zIndex} transition-[transform,opacity] duration-150 motion-reduce:transition-none`}
      style={{
        boxShadow:
          '0 2px 0 #e5e7eb,0 4px 0 #9ca3af,0 6px 0 #4b5563,0 10px 12px rgba(0,0,0,0.45),inset 0 4px 8px rgba(255,255,255,0.72),inset 0 -4px 8px rgba(0,0,0,0.45)',
        border: '1px solid rgba(255,255,255,0.42)',
      }}
    >
      <img src={src} alt="player token" className="h-full w-full rounded-full object-cover aspect-square" style={{ objectPosition: 'center' }} loading="lazy" />
    </div>
  );
}

export default function BoardTile({ tile, index, playersOnTile = [], ownerPlayer, houses = 0, hotel = false, isStepped = false, onClick, boardSize = 920 }) {
  const { col, row } = getTilePosition(index);
  const { bg, text, border } = tile.style;
  const isCorner = ['go', 'jail', 'freeParking', 'goToJail'].includes(tile.type);
  const isOwnable = ['property', 'railroad', 'utility'].includes(tile.type);
  const isCompactBoard = boardSize < 690;
  const isDenseBoard = boardSize < 625;
  const displayName = getDisplayName(tile, isCompactBoard);
  const showPrice = Boolean(tile.priceLabel);
  const ownerTheme = ownerPlayer ? getTokenTheme(ownerPlayer.tokenId) : null;
  const ownershipIcons = ownerPlayer
    ? hotel
      ? [FaBuilding]
      : houses > 0
        ? Array.from({ length: houses }, () => FaHouse)
        : [FaBookmark]
    : [];

  const tileShellRadius = isCompactBoard
    ? isCorner
      ? 'rounded-xl md:rounded-2xl pb-[3px] md:pb-[5px]'
      : 'rounded-lg md:rounded-xl pb-[4px] md:pb-[6px]'
    : isCorner
      ? 'rounded-2xl md:rounded-[1.75rem] pb-[4px] md:pb-[8px]'
      : 'rounded-xl md:rounded-2xl pb-[6px] md:pb-[10px]';

  const innerRadius = isCompactBoard
    ? isCorner
      ? 'rounded-xl md:rounded-2xl px-[3px] md:px-[4px]'
      : 'rounded-lg md:rounded-xl'
    : isCorner
      ? 'rounded-2xl md:rounded-[1.75rem] px-[4px] md:px-[6px]'
      : 'rounded-xl md:rounded-2xl';

  const renderPlayers = () => {
    const count = playersOnTile.length;
    if (count === 0) return null;
    if (count === 1) return <PlayerCoin src={playersOnTile[0].img} size={isCompactBoard ? 'w-[58cqmin] h-[58cqmin]' : 'w-[70cqmin] h-[70cqmin]'} />;
    if (count === 2) {
      return (
        <div className="flex h-full w-full items-center justify-center">
          <PlayerCoin src={playersOnTile[0].img} size={isCompactBoard ? 'w-[44cqmin] h-[44cqmin]' : 'w-[52cqmin] h-[52cqmin]'} extraClass="translate-x-[10cqmin]" zIndex="z-10" />
          <PlayerCoin src={playersOnTile[1].img} size={isCompactBoard ? 'w-[44cqmin] h-[44cqmin]' : 'w-[52cqmin] h-[52cqmin]'} extraClass="-translate-x-[4cqmin]" zIndex="z-20" />
        </div>
      );
    }
    if (count === 3) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center">
          <PlayerCoin src={playersOnTile[0].img} size={isCompactBoard ? 'w-[38cqmin] h-[38cqmin]' : 'w-[44cqmin] h-[44cqmin]'} extraClass="translate-y-[10cqmin]" zIndex="z-30" />
          <div className="flex w-full items-center justify-center">
            <PlayerCoin src={playersOnTile[1].img} size={isCompactBoard ? 'w-[38cqmin] h-[38cqmin]' : 'w-[44cqmin] h-[44cqmin]'} extraClass="translate-x-[10cqmin]" zIndex="z-20" />
            <PlayerCoin src={playersOnTile[2].img} size={isCompactBoard ? 'w-[38cqmin] h-[38cqmin]' : 'w-[44cqmin] h-[44cqmin]'} extraClass="-translate-x-[5cqmin]" zIndex="z-10" />
          </div>
        </div>
      );
    }
    return (
      <div className="grid h-full w-full grid-cols-2 grid-rows-2 place-items-center gap-[3px]">
        {playersOnTile.slice(0, 4).map((player) => <PlayerCoin key={player.playerId} src={player.img} size={isCompactBoard ? 'w-[31cqmin] h-[31cqmin]' : 'w-[36cqmin] h-[36cqmin]'} />)}
      </div>
    );
  };

  const labelStyle = {
    fontSize: isCorner
      ? isCompactBoard
        ? 'clamp(7.5px, 10.5cqmin, 13px)'
        : 'clamp(8px, 13cqmin, 24px)'
      : isCompactBoard
        ? 'clamp(7px, 10.7cqmin, 12px)'
        : 'clamp(8px, 15cqmin, 26px)',
    textShadow: '0px 1px 1px rgba(255,255,255,0.8)',
  };

  const nameStyle = {
    display: '-webkit-box',
    WebkitLineClamp: isCorner ? 2 : 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
    maxWidth: '98%',
  };

  const priceClassName = isCompactBoard
    ? 'mt-[1px] rounded-full bg-white/34 px-1.5 py-[1px] text-[clamp(7px,7.9cqmin,9px)] font-black tracking-normal shadow-sm'
    : 'mt-0.5 text-[clamp(8px,12cqmin,20px)] font-bold tracking-wider';

  return (
    <div
      className={`relative bg-[#d6bfab] shadow-[0_10px_18px_rgba(95,67,43,0.16)] group cursor-pointer touch-manipulation select-none transform-gpu transition-[transform,filter] duration-150 ${tileShellRadius}`}
      data-tile-index={index}
      style={{
        gridColumn: col,
        gridRow: row,
        containerType: 'size',
        transform: isStepped ? 'translate3d(0, 4px, 0) scale3d(0.995, 0.965, 1)' : 'translate3d(0, 0, 0) scale3d(1, 1, 1)',
        filter: isStepped ? 'brightness(1.08)' : 'brightness(1)',
      }}
      onClick={(event) => onClick?.(tile, event.currentTarget.getBoundingClientRect(), index)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onClick?.(tile, event.currentTarget.getBoundingClientRect(), index);
        }
      }}
      tabIndex={0}
      role="button"
      aria-label={`جزئیات خانه ${tile.name}`}
    >
      <div className={`flex h-full w-full flex-col items-center justify-center relative border-b-4 border-t-2 border-x-2 shadow-inner overflow-hidden ${bg} ${text} ${border} ${innerRadius}`}>
        {isOwnable ? (
          <div className={`absolute left-0 right-0 top-0 z-10 flex items-center justify-center border-b-2 bg-white/28 ${border} ${isDenseBoard ? 'h-[21%]' : 'h-[25%]'}`}>
            {ownerPlayer ? (
              <div className="flex max-w-[88%] flex-wrap items-center justify-center gap-[2px] md:gap-[4px]">
                {ownershipIcons.map((IconComponent, iconIndex) => (
                  <IconComponent
                    key={`${index}-${iconIndex}`}
                    className={`drop-shadow-md ${ownershipIcons.length > 2 ? 'text-[9cqmin]' : 'text-[12cqmin]'}`}
                    style={{ color: ownerTheme?.accent || '#64748b', filter: 'drop-shadow(0 2px 3px rgba(15,23,42,0.35))' }}
                  />
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {tile.bgIcon ? <div className={`pointer-events-none absolute inset-0 flex items-center justify-center opacity-25 ${isCompactBoard ? 'text-[50cqmin]' : 'text-[60cqmin]'}`}>{tile.bgIcon}</div> : null}

        <div
          className={`z-10 flex h-full w-full flex-col items-center justify-center text-center font-black leading-[1.05] whitespace-pre-line break-words ${isOwnable ? (isDenseBoard ? 'pt-[24%]' : 'pt-[30%]') : (isCompactBoard ? 'p-1' : 'p-2')}`}
          dir="rtl"
          style={labelStyle}
        >
          <span style={nameStyle}>{displayName}</span>
          {showPrice ? <span className={priceClassName}>{tile.priceLabel}</span> : null}
        </div>

        {playersOnTile.length > 0 ? (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center transition-opacity duration-150 group-hover:opacity-30 group-focus-within:opacity-30">
            {renderPlayers()}
          </div>
        ) : null}
      </div>
    </div>
  );
}
