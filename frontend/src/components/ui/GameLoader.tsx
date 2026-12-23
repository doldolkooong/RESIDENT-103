interface GameLoaderProps {
  message?: string;
}

export function GameLoader({ message = '불러오는 중...' }: GameLoaderProps) {
  return (
    <div className="r103-loader" role="status" aria-live="polite">
      <span className="r103-spinner" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
