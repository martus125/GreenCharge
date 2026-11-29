import { AlertCircle, RefreshCw } from 'lucide-react';

interface ErrorMessageProps {
  message: string;
  onRetry?: () => void;
}

export default function ErrorMessage({
  message,
  onRetry,
}: ErrorMessageProps) {
  return (
    <div className="state-panel error-panel" role="alert">
      <AlertCircle size={30} />

      <h3>Something went wrong</h3>

      <p>{message}</p>

      {onRetry && (
        <button
          className="button button-secondary"
          onClick={onRetry}
        >
          <RefreshCw size={16} />
          Try again
        </button>
      )}
    </div>
  );
}