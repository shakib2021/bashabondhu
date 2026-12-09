/** Render an accessible loading status with optional compact styling and label. */
export default function AppLoader({
  label = 'Loading...',
  compact = false,
  className = '',
}) {
  // Expose loading as a polite status so assistive technology announces it without interrupting.
  return (
    <div
      className={`app-loader${compact ? ' app-loader-compact' : ''}${className ? ` ${className}` : ''}`}
      role="status"
      aria-live="polite"
    >
      <img className="app-loader-image" src="/loader.png" alt="" aria-hidden="true" />
      {/* Keep the visual spinner useful on compact screens without forcing visible status copy. */}
      {label && <span className="app-loader-label">{label}</span>}
    </div>
  );
}
