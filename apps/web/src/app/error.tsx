'use client';
import { StateScreen } from '@/components/state/StateScreen';

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <StateScreen kind="error" onRetry={reset} />;
}
