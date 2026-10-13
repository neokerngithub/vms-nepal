export function Emblem({ size = 64 }: { size?: number }) {
  return (
    <div
      className="bg-brand shadow-glow flex items-center justify-center rounded-2xl font-display font-bold text-primary-foreground"
      style={{ width: size, height: size, fontSize: size * 0.5 }}
    >
      V
    </div>
  );
}
