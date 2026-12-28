// Small key/list store: Upstash Redis over REST when configured, otherwise per-instance memory.
const redis = () => {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
};

async function command<T>(...args: (string | number)[]): Promise<T> {
  const { url, token } = redis()!;
  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(args),
    cache: "no-store",
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw new Error(`Store request failed with ${response.status}`);
  return ((await response.json()) as { result: T }).result;
}

type Memory = { keys: Map<string, { count: number; expires: number }>; lists: Map<string, string[]> };
const memory = ((globalThis as { __boreal?: Memory }).__boreal ??= { keys: new Map(), lists: new Map() });

function live(key: string) {
  const entry = memory.keys.get(key);
  return entry && entry.expires > Date.now() ? entry : undefined;
}

export const store = {
  persistent: () => redis() !== null,

  /** Returns true only for the first caller within the TTL. */
  async claim(key: string, ttlSeconds: number): Promise<boolean> {
    if (redis()) return (await command<string | null>("SET", key, "1", "NX", "EX", ttlSeconds)) === "OK";
    if (live(key)) return false;
    memory.keys.set(key, { count: 1, expires: Date.now() + ttlSeconds * 1000 });
    return true;
  },

  async release(key: string): Promise<void> {
    if (redis()) await command("DEL", key);
    else memory.keys.delete(key);
  },

  /** Fixed-window counter for rate limiting. */
  async hit(key: string, windowSeconds: number): Promise<number> {
    if (redis()) {
      await command("SET", key, 0, "NX", "EX", windowSeconds);
      return command<number>("INCR", key);
    }
    const entry = live(key) ?? { count: 0, expires: Date.now() + windowSeconds * 1000 };
    entry.count += 1;
    memory.keys.set(key, entry);
    return entry.count;
  },

  async push(list: string, value: unknown, max = 50): Promise<void> {
    const json = JSON.stringify(value);
    if (redis()) {
      await command("LPUSH", list, json);
      await command("LTRIM", list, 0, max - 1);
    } else {
      memory.lists.set(list, [json, ...(memory.lists.get(list) ?? [])].slice(0, max));
    }
  },

  async list<T>(list: string): Promise<T[]> {
    const items: string[] = redis() ? await command<string[]>("LRANGE", list, 0, -1) : (memory.lists.get(list) ?? []);
    return items.map((item) => JSON.parse(item) as T);
  },
};
