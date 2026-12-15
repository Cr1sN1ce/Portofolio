export default function Loading() {
  return (
    <div role="status" aria-busy className="grid gap-4 animate-pulse">
      {[32, 120, 240].map((height) => (
        <div key={height} className="rounded bg-secondary" style={{ height }} />
      ))}
    </div>
  );
}
