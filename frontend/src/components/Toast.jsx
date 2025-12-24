export function Toast({ text }) {
  if (!text) return null;
  return (
    <div className="card" style={{ marginTop: 12 }}>
      <div className="small"><b>Status:</b> {text}</div>
    </div>
  );
}
