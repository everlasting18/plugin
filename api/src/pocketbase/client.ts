import PocketBase from "pocketbase";

export interface PocketBaseClientOptions {
  url: string;
  token?: string;
  identity?: string;
  password?: string;
}

export interface PocketBaseListResult<T> {
  items: T[];
}

export function createPocketBaseCollectionClient(options: PocketBaseClientOptions) {
  const pb = new PocketBase(options.url);
  pb.autoCancellation(false);

  const initialToken = options.token?.trim() ?? "";
  if (initialToken) {
    pb.authStore.save(initialToken, null);
  }

  let sessionPromise: Promise<string> | null = null;

  async function authenticate(): Promise<string> {
    if (pb.authStore.token) return pb.authStore.token;

    if (!options.url || !options.identity || !options.password) {
      throw new Error("PocketBase credentials are missing. Set url with identity and password.");
    }

    const identity = options.identity;
    const password = options.password;

    if (sessionPromise) return sessionPromise;

    sessionPromise = (async () => {
      try {
        await pb.collection("_superusers").authWithPassword(identity, password);
      } catch {
        await pb.admins.authWithPassword(identity, password);
      } finally {
        sessionPromise = null;
      }

      const token = pb.authStore.token?.trim() ?? "";
      if (!token) {
        throw new Error("PocketBase auth succeeded but no token was returned.");
      }

      return token;
    })();

    return sessionPromise;
  }

  async function getList<T>(
    collectionName: string,
    {
      filter,
      page = 1,
      perPage = 30,
    }: {
      filter?: string;
      page?: number;
      perPage?: number;
    } = {},
  ): Promise<PocketBaseListResult<T>> {
    await authenticate();
    const result = await pb.collection<T>(collectionName).getList(page, perPage, {
      filter,
    });
    return { items: result.items };
  }

  async function create<T>(
    collectionName: string,
    body: Record<string, unknown>,
  ): Promise<T> {
    await authenticate();
    return await pb.collection<T>(collectionName).create(body);
  }

  async function update<T>(
    collectionName: string,
    recordId: string,
    body: Record<string, unknown>,
  ): Promise<T> {
    await authenticate();
    return await pb.collection<T>(collectionName).update(recordId, body);
  }

  return {
    getList,
    create,
    update,
  };
}
