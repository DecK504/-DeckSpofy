import logoSrc from '../assets/logo.png';

/**
 * Official DeckSpofy brand logo component.
 * Uses the exact official logo file untouched, keeping original colors and proportions.
 */
export function BrandLogo({
  size = 'md',
  showText = true,
  vertical = false,
  subtitle = null,
}) {
  const pxMap = {
    xs: 28,
    sm: 36,
    md: 42,
    lg: 68,
    hero: 108,
  };
  const imgSize = pxMap[size] || 42;

  return (
    <div
      style={{
        display: 'inline-flex',
        flexDirection: vertical ? 'column' : 'row',
        alignItems: 'center',
        gap: vertical ? 10 : 12,
        textAlign: vertical ? 'center' : 'left',
      }}
    >
      <img
        src={logoSrc}
        alt="DeckSpofy Official Logo"
        width={imgSize}
        height={imgSize}
        style={{
          width: imgSize,
          height: imgSize,
          objectFit: 'contain',
          flexShrink: 0,
        }}
      />
      {showText && (
        <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.1 }}>
          <span
            style={{
              fontFamily: 'var(--ds-font-display)',
              fontWeight: 800,
              fontSize:
                size === 'hero'
                  ? '1.85rem'
                  : size === 'lg'
                    ? '1.45rem'
                    : size === 'sm'
                      ? '1.08rem'
                      : '1.22rem',
              letterSpacing: '-0.03em',
              color: '#FFFFFF',
            }}
          >
            Deck<span style={{ color: 'var(--ds-sky-blue)' }}>Spofy</span>
          </span>
          {subtitle && (
            <span style={{ fontSize: '0.78rem', color: 'var(--ds-text-secondary)', marginTop: 4 }}>
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
