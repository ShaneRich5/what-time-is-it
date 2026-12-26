/** The sun or moon, placed by the local hour. It rises on the left and sets on the right. */
export function SkyDisc({ hour, size, height }: { hour: number; size: number; height: string }) {
  const sunUp = hour >= 6 && hour < 18;
  const progress = ((hour + (sunUp ? 18 : 6)) % 24) / 12;
  return (
    <span
      aria-hidden
      className="disc"
      style={{
        width: size,
        height: size,
        left: `${12 + progress * 76}%`,
        top: `calc(12px + (${height}) * ${(1 - Math.sin(Math.PI * progress)).toFixed(3)})`,
        background: sunUp ? '#ffe24f' : '#ece8ff',
      }}
    />
  );
}
