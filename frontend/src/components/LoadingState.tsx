import { LoaderCircle } from 'lucide-react';

interface LoadingStateProps {
  message?: string;
}

export default function LoadingState({
  message = 'Loading data...',
}: LoadingStateProps) {
  return (
    <div className="state-panel" role="status">
      <LoaderCircle
        className="spinner"
        size={32}
      />

      <p>{message}</p>
    </div>
  );
}