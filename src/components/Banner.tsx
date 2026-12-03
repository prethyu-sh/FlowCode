import { useAppStore } from '../store';

export function Banner() {
  const workerStatus = useAppStore((s) => s.workerStatus);
  const workerError = useAppStore((s) => s.workerError);
  const syntaxError = useAppStore((s) => s.syntaxError);

  if (workerStatus === 'error' && workerError) {
    return (
      <div className="banner banner--error" role="alert">
        {workerError}
      </div>
    );
  }

  if (syntaxError) {
    return (
      <div className="banner banner--error" role="alert">
        {syntaxError.message}
      </div>
    );
  }

  return null;
}
