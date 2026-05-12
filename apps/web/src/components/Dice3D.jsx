const Dice3D = ({ value, rolling, size = 64 }) => {
  const tz = size / 2;

  const getRotation = (val) => {
    switch (val) {
      case 1: return 'rotateX(0deg) rotateY(0deg)';
      case 2: return 'rotateX(0deg) rotateY(-90deg)';
      case 3: return 'rotateX(0deg) rotateY(180deg)';
      case 4: return 'rotateX(0deg) rotateY(90deg)';
      case 5: return 'rotateX(-90deg) rotateY(0deg)';
      case 6: return 'rotateX(90deg) rotateY(0deg)';
      default: return 'rotateX(0deg) rotateY(0deg)';
    }
  };

  const faceClasses =
    'absolute h-full w-full flex items-center justify-center bg-gradient-to-br from-[#fbf8f0] via-[#f1e8d7] to-[#dfd0b7] border-[1px] border-[#8c7a63] text-4xl font-black text-[#513c2a]';

  const finalRotation = getRotation(value);
  const rollingRotation = `${finalRotation} rotateX(1080deg) rotateY(1440deg) rotateZ(720deg)`;

  return (
    <div style={{ width: size, height: size, perspective: '900px' }}>
      <div
        style={{
          width: '100%',
          height: '100%',
          transformStyle: 'preserve-3d',
          transform: 'rotateX(-12deg) rotateY(18deg)',
        }}
      >
        <div
          className="relative h-full w-full"
          style={{
            transformStyle: 'preserve-3d',
            transition: rolling
              ? 'transform 3s cubic-bezier(0.16, 0.82, 0.2, 1)'
              : 'none',
            transform: rolling ? rollingRotation : finalRotation,
          }}
        >
          <div className={faceClasses} style={{ transform: `rotateY(0deg) translateZ(${tz}px)` }}>1</div>
          <div className={faceClasses} style={{ transform: `rotateY(90deg) translateZ(${tz}px)` }}>2</div>
          <div className={faceClasses} style={{ transform: `rotateY(180deg) translateZ(${tz}px)` }}>3</div>
          <div className={faceClasses} style={{ transform: `rotateY(-90deg) translateZ(${tz}px)` }}>4</div>
          <div className={faceClasses} style={{ transform: `rotateX(90deg) translateZ(${tz}px)` }}>5</div>
          <div className={faceClasses} style={{ transform: `rotateX(-90deg) translateZ(${tz}px)` }}>6</div>
        </div>
      </div>
    </div>
  );
};

export default Dice3D;
