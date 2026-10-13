export function Placeholder({ title, text }: { title: string; text: string }) {
  return (
    <div className="mx-auto max-w-xl p-6">
      <div className="rounded-2xl border bg-card p-8 text-center">
        <h2 className="text-xl font-semibold">{title}</h2>
        <p className="mt-2 text-muted-foreground">{text}</p>
      </div>
    </div>
  );
}
