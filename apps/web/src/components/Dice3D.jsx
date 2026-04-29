const Dice3D = ({ value, rolling, size = 64 }) => {
  const tz = size / 2;

  const getRotation = (val) => {
    switch (val) {
      case 1: return "rotateX(0deg) rotateY(0deg)";
      case 2: return "rotateX(0deg) rotateY(-90deg)";
      case 3: return "rotateX(0deg) rotateY(180deg)";
      case 4: return "rotateX(0deg) rotateY(90deg)";
      case 5: return "rotateX(-90deg) rotateY(0deg)";
      case 6: return "rotateX(90deg) rotateY(0deg)";
      default: return "rotateX(0deg) rotateY(0deg)";
    }
  };

  const faceClasses =
    "absolute w-full h-full flex items-center justify-center bg-gradient-to-br from-[#f8f9fa] to-[#e9ecef] border-[1px] border-gray-300 text-4xl font-black text-slate-800";

  return (
    <div style={{ width: size, height: size, perspective: "800px" }}>
      <div
        style={{
          width: "100%",
          height: "100%",
          transformStyle: "preserve-3d",
          transform: "rotateX(-10deg) rotateY(15deg)",
        }}
      >
        <div
          className="w-full h-full relative"
          style={{
            transformStyle: "preserve-3d",
            transition: rolling
              ? "transform 0.8s ease-in-out"
              : "transform 1s cubic-bezier(0.175, 0.885, 0.32, 1.275)",
            transform: rolling
              ? "rotateX(720deg) rotateY(1080deg) rotateZ(360deg)"
              : getRotation(value),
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