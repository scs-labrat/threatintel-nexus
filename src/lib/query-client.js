import { QueryClient } from '@tanstack/react-query';

function statusOf(error) {
  return (
    error?.status ||
    error?.response?.status ||
    error?.originalError?.response?.status ||
    null
  );
}

function retryAfterMs(error) {
  const headers = error?.response?.headers || error?.originalError?.response?.headers;
  const seconds = Number(headers?.['retry-after']);
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 3000;
}

export const queryClientInstance = new QueryClient({
	defaultOptions: {
		queries: {
			refetchOnWindowFocus: false,
			// A rate limit is transient: wait out the interval the server asked for
			// instead of firing again immediately, which only deepens the burst.
			retry: (failureCount, error) => statusOf(error) === 429 && failureCount < 1,
			retryDelay: retryAfterMs,
		},
	},
});