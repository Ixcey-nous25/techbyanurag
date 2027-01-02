const configuredUrl = import.meta.env.PUBLIC_VISITOR_COUNTER_URL?.trim() ?? '';

function validateEndpoint(value: string): string {
  let endpoint: URL;
  try {
    endpoint = new URL(value);
  } catch {
    throw new Error('PUBLIC_VISITOR_COUNTER_URL must be an absolute HTTPS origin.');
  }

  const localEndpoint =
    import.meta.env.DEV &&
    endpoint.protocol === 'http:' &&
    ['localhost', '127.0.0.1'].includes(endpoint.hostname);
  if (
    (endpoint.protocol !== 'https:' && !localEndpoint) ||
    endpoint.username ||
    endpoint.password ||
    endpoint.pathname !== '/' ||
    endpoint.search ||
    endpoint.hash
  ) {
    throw new Error('PUBLIC_VISITOR_COUNTER_URL must be an HTTPS origin without credentials or a path.');
  }

  return endpoint.origin;
}

export const visitorCounterUrl = configuredUrl ? validateEndpoint(configuredUrl) : '';
