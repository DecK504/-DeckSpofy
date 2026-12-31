export function SkeletonCards({ count = 6 }) {
  return (
    <div className="card-grid">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="media-card" aria-hidden="true">
          <div className="skeleton" style={{ width: '100%', aspectRatio: '1/1' }} />
          <div className="skeleton" style={{ height: 15, width: '78%' }} />
          <div className="skeleton" style={{ height: 12, width: '54%' }} />
        </div>
      ))}
    </div>
  );
}

export function SkeletonRows({ count = 5 }) {
  return (
    <div className="track-list" aria-hidden="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="track-row">
          <div className="skeleton" style={{ width: 20, height: 16 }} />
          <div className="skeleton" style={{ width: 48, height: 48, borderRadius: 8 }} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div className="skeleton" style={{ height: 14, width: '42%' }} />
            <div className="skeleton" style={{ height: 11, width: '28%' }} />
          </div>
          <div className="skeleton" style={{ width: 64, height: 24, borderRadius: 99 }} />
        </div>
      ))}
    </div>
  );
}
