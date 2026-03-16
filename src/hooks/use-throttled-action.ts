import { useCallback, useRef, useState } from "react";

/**
 * Returns a wrapped version of `action` that ignores invocations
 * during the cooldown window after the previous call completes.
 */
export function useThrottledAction<T extends (...args: unknown[]) => Promise<unknown>>(
  action: T,
  cooldownMs = 2000
) {
  const [isThrottled, setIsThrottled] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();

  const throttled = useCallback(
    async (...args: Parameters<T>) => {
      if (isThrottled) return;
      setIsThrottled(true);
      try {
        return await action(...args);
      } finally {
        timerRef.current = setTimeout(() => setIsThrottled(false), cooldownMs);
      }
    },
    [action, cooldownMs, isThrottled]
  );

  return { throttled, isThrottled } as const;
}
