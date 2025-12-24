export function KV({ k, v, link }) {
  return (
    <div className="kv">
      <div className="k">{k}</div>
      <div className="v">
        {link ? <a href={link} target="_blank" rel="noreferrer">{v}</a> : v}
      </div>
    </div>
  );
}
