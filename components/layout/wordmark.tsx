export function Wordmark({ size = 28 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight">
      <svg width={size} height={size} viewBox="0 0 100 100" fill="currentColor" className="text-primary" aria-hidden="true">
        <path
          fillRule="evenodd"
          d="M1 30L37 30.5Q51.4 30.8 56.3 44.4C58.8 32.8 48.4 26.4 34 27.4Q52 6.2 69 13.7Q73 15.4 75.2 20L99 24.3L75.3 28Q73.7 29.7 70.4 36.5L63.6 49.4Q60 56 53.1 60.5L10.6 88.6L28.2 55.8C16 53.3 8.9 41.6 1 30ZM15 37.2Q25.6 52.8 50 54C44.8 40.5 33 39.4 15 37.2ZM63 21.2A2.8 2.8 0 1 0 68.6 21.2A2.8 2.8 0 1 0 63 21.2Z"
        />
      </svg>
      Kerynex
    </span>
  );
}
