import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const TOKEN_COOKIE = 'bknd_token';
const TOKEN_STORAGE_KEY = 'bknd_token';

const getBkndUrl = () => {
      const url =
            process.env.NEXT_PUBLIC_BKND_URL ||
            process.env.BKND_URL ||
            'http://localhost:3001';

      return url.replace(/\/$/, '');
};

const getCookieValue = (cookieHeader, name) => {
      if (!cookieHeader) return null;
      const match = cookieHeader.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
      return match ? decodeURIComponent(match[1]) : null;
};

const getBrowserToken = () => {
      if (typeof window === 'undefined') return null;
      return (
            window.localStorage.getItem(TOKEN_STORAGE_KEY) ||
            getCookieValue(document.cookie, TOKEN_COOKIE)
      );
};

const setBrowserToken = (token) => {
      if (typeof window === 'undefined') return;

      if (token) {
            window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
            document.cookie = `${TOKEN_COOKIE}=${encodeURIComponent(
                  token
            )}; path=/; max-age=604800; samesite=lax`;
      } else {
            window.localStorage.removeItem(TOKEN_STORAGE_KEY);
            document.cookie = `${TOKEN_COOKIE}=; path=/; max-age=0; samesite=lax`;
      }
};

const normalizeError = (error) => {
      if (!error) return null;
      if (error instanceof Error) return error;
      return new Error(error.message || error.error || 'bknd request failed');
};

const normalizeUser = (user) => {
      if (!user) return null;
      return {
            ...user,
            id: user.id,
            email: user.email,
            user_metadata: user.user_metadata || {},
      };
};

class BkndQueryBuilder {
      constructor(client, entity) {
            this.client = client;
            this.entity = entity;
            this.query = {};
            this.mode = 'select';
            this.payload = null;
            this.expectSingle = false;
      }

      select(columns = '*') {
            if (columns && columns !== '*') {
                  this.query.select = columns
                        .split(',')
                        .map((column) => column.trim())
                        .filter(Boolean);
            }
            return this;
      }

      eq(field, value) {
            this.query.where = {
                  ...(this.query.where || {}),
                  [field]: { $eq: value },
            };
            return this;
      }

      single() {
            this.expectSingle = true;
            this.query.limit = 1;
            this.query.offset = 0;
            return this;
      }

      insert(payload) {
            this.mode = Array.isArray(payload) ? 'createMany' : 'createOne';
            this.payload = payload;
            return this;
      }

      upsert(payload) {
            this.mode = Array.isArray(payload) ? 'createMany' : 'createOne';
            this.payload = payload;
            return this;
      }

      update(payload) {
            this.mode = 'update';
            this.payload = payload;
            return this;
      }

      async then(resolve, reject) {
            try {
                  return resolve(await this.execute());
            } catch (error) {
                  if (reject) return reject(error);
                  throw error;
            }
      }

      async execute() {
            try {
                  if (this.mode === 'createOne') {
                        const body = await this.client.request(
                              `/api/data/entity/${this.entity}`,
                              {
                                    method: 'POST',
                                    body: this.payload,
                              }
                        );
                        return { data: [body.data || body], error: null };
                  }

                  if (this.mode === 'createMany') {
                        const body = await this.client.request(
                              `/api/data/entity/${this.entity}`,
                              {
                                    method: 'POST',
                                    body: this.payload,
                              }
                        );
                        return { data: body.data || body, error: null };
                  }

                  if (this.mode === 'update') {
                        const id =
                              this.query.where?.id?.$eq ||
                              this.query.where?.id?.eq ||
                              this.payload?.id;

                        const body = id
                              ? await this.client.request(
                                      `/api/data/entity/${this.entity}/${id}`,
                                      {
                                            method: 'PATCH',
                                            body: this.payload,
                                      }
                                )
                              : await this.client.request(
                                      `/api/data/entity/${this.entity}`,
                                      {
                                            method: 'PATCH',
                                            body: {
                                                  update: this.payload,
                                                  where: this.query.where,
                                            },
                                      }
                                );

                        return { data: body.data || body, error: null };
                  }

                  const query = new URLSearchParams();
                  Object.entries(this.query).forEach(([key, value]) => {
                        query.set(
                              key,
                              typeof value === 'string'
                                    ? value
                                    : JSON.stringify(value)
                        );
                  });

                  const body = await this.client.request(
                        `/api/data/entity/${this.entity}${
                              query.toString() ? `?${query.toString()}` : ''
                        }`
                  );
                  const data = body.data || body;
                  return {
                        data: this.expectSingle
                              ? Array.isArray(data)
                                    ? data[0] || null
                                    : data
                              : data,
                        error: null,
                  };
            } catch (error) {
                  return { data: this.expectSingle ? null : [], error };
            }
      }
}

class BkndStorageBucket {
      constructor(client) {
            this.client = client;
      }

      async upload(path, file) {
            try {
                  const uploadPath = path.split('/').pop();
                  const body = await this.client.request(
                        `/api/media/upload/${encodeURIComponent(uploadPath)}`,
                        {
                              method: 'POST',
                              rawBody: file,
                              headers: {
                                    'Content-Type':
                                          file.type ||
                                          'application/octet-stream',
                              },
                        }
                  );

                  return {
                        data: {
                              ...(body.data || body),
                              path: body.data?.path || body.path || uploadPath,
                        },
                        error: null,
                  };
            } catch (error) {
                  return { data: null, error };
            }
      }
}

class BkndStorage {
      constructor(client) {
            this.client = client;
      }

      from() {
            return new BkndStorageBucket(this.client);
      }
}

export class BkndClient {
      constructor({ token, cookieHeader } = {}) {
            this.baseUrl = getBkndUrl();
            this.token = token || getCookieValue(cookieHeader, TOKEN_COOKIE);
            this.storage = new BkndStorage(this);
            this.auth = {
                  getSession: this.getSession.bind(this),
                  signInWithPassword: this.signInWithPassword.bind(this),
                  signUp: this.signUp.bind(this),
                  signOut: this.signOut.bind(this),
                  signInWithOAuth: this.signInWithOAuth.bind(this),
            };
      }

      setToken(token) {
            this.token = token;
            setBrowserToken(token);
            this.onAuthStateChange?.();
      }

      async request(path, options = {}) {
            const headers = new Headers(options.headers || {});
            headers.set('Accept', 'application/json');

            if (this.token) headers.set('Authorization', `Bearer ${this.token}`);
            if (options.body && !options.rawBody) {
                  headers.set('Content-Type', 'application/json');
            }

            const response = await fetch(`${this.baseUrl}${path}`, {
                  method: options.method || 'GET',
                  headers,
                  body: options.rawBody
                        ? options.rawBody
                        : options.body
                        ? JSON.stringify(options.body)
                        : undefined,
            });

            const contentType = response.headers.get('content-type') || '';
            const body = contentType.includes('application/json')
                  ? await response.json()
                  : await response.text();

            if (!response.ok) {
                  throw normalizeError(body);
            }

            return body;
      }

      from(entity) {
            return new BkndQueryBuilder(this, entity);
      }

      async getSession() {
            try {
                  if (!this.token) {
                        this.token = getBrowserToken();
                  }

                  if (!this.token) {
                        return { data: { session: null }, error: null };
                  }

                  const body = await this.request('/api/auth/me');
                  const user = normalizeUser(body.user || body.data?.user);

                  return {
                        data: {
                              session: user
                                    ? {
                                            user,
                                            access_token: this.token,
                                      }
                                    : null,
                        },
                        error: null,
                  };
            } catch (error) {
                  this.setToken(null);
                  return { data: { session: null }, error };
            }
      }

      async signInWithPassword(values) {
            try {
                  const body = await this.request('/api/auth/password/login', {
                        method: 'POST',
                        body: values,
                  });

                  if (body.token) this.setToken(body.token);

                  return {
                        data: {
                              session: {
                                    user: normalizeUser(body.user),
                                    access_token: body.token,
                              },
                              user: normalizeUser(body.user),
                        },
                        error: null,
                  };
            } catch (error) {
                  return { data: null, error };
            }
      }

      async signUp(values) {
            try {
                  const body = await this.request(
                        '/api/auth/password/register',
                        {
                              method: 'POST',
                              body: values,
                        }
                  );

                  if (body.token) this.setToken(body.token);

                  return {
                        data: {
                              session: {
                                    user: normalizeUser(body.user),
                                    access_token: body.token,
                              },
                              user: normalizeUser(body.user),
                        },
                        error: null,
                  };
            } catch (error) {
                  return { data: null, error };
            }
      }

      async signOut() {
            try {
                  await this.request('/api/auth/logout');
            } catch {}

            this.setToken(null);
            return { error: null };
      }

      async signInWithOAuth() {
            return {
                  data: null,
                  error: new Error(
                        'OAuth is not configured in this bknd template yet.'
                  ),
            };
      }

      channel() {
            return {
                  on: () => this.channel(),
                  subscribe: () => {},
            };
      }

      removeChannel() {}
}

const BkndContext = createContext(null);

export const createBrowserBkndClient = () =>
      new BkndClient({ token: getBrowserToken() });

export const createServerBkndClient = (ctx) =>
      new BkndClient({ cookieHeader: ctx?.req?.headers?.cookie });

export const BkndProvider = ({ client, children }) => {
      const [session, setSession] = useState(null);
      const value = useMemo(() => ({ client, session, setSession }), [client, session]);

      useEffect(() => {
            let mounted = true;
            client.onAuthStateChange = async () => {
                  const {
                        data: { session: nextSession },
                  } = await client.auth.getSession();
                  if (mounted) setSession(nextSession);
            };
            client.onAuthStateChange();
            return () => {
                  mounted = false;
            };
      }, [client]);

      return <BkndContext.Provider value={value}>{children}</BkndContext.Provider>;
};

export const useBkndClient = () => {
      const context = useContext(BkndContext);
      if (!context) throw new Error('useBkndClient must be used within BkndProvider');
      return context.client;
};

export const useSession = () => {
      const context = useContext(BkndContext);
      if (!context) throw new Error('useSession must be used within BkndProvider');
      return context.session;
};

export const getBkndMediaUrl = (path) =>
      path ? `${getBkndUrl()}/api/media/file/${encodeURIComponent(path)}` : '';
