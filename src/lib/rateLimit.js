const RATE_LIMIT_PATTERN = /rate limit|too many requests|\b429\b/i;

function errorText(err) {
  return [err?.message, err?.data?.message, err?.response?.data?.message, err?.status]
    .filter(Boolean)
    .join(" ");
}

function retryDelayMs(text, attempt) {
  const match = text.match(/retry after (\d+)/i);
  if (match) return (Number(match[1]) + 1) * 1000;
  return 5000 * (attempt + 1);
}

export async function withRateLimitRetry(fn, maxRetries = 4) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      const text = errorText(err);

      if (!RATE_LIMIT_PATTERN.test(text) || attempt >= maxRetries) {
        throw err;
      }

      await new Promise((resolve) => setTimeout(resolve, retryDelayMs(text, attempt)));
    }
  }
}