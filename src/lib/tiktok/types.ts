/**
 * Contrato del cliente de TikTok. Solo APIs oficiales: Login Kit (OAuth) + Display API
 * (`user.info.*`, `video.list`). Nunca scraping. El modo mock implementa el mismo contrato.
 */

export type TikTokTokens = {
  accessToken: string;
  refreshToken: string;
  /** Segundos de vida del access token (leer de la respuesta, no asumir). */
  expiresIn: number;
  refreshExpiresIn: number;
  openId: string;
  scope: string;
};

export type TikTokUser = {
  openId: string;
  displayName: string;
  /** Requiere `user.info.profile`; puede faltar. */
  username: string | null;
  /** Requiere `user.info.stats`; null si no se concedió el scope. */
  followerCount: number | null;
  avatarUrl: string | null;
};

export type TikTokVideo = {
  id: string;
  /** Unix en segundos. */
  createTime: number;
  title: string;
  description: string;
  coverImageUrl: string | null;
  shareUrl: string;
  viewCount: number;
  likeCount: number;
};

export interface TikTokClient {
  readonly mode: "mock" | "live";
  getAuthorizeUrl(state: string): string;
  exchangeCode(code: string): Promise<TikTokTokens>;
  refresh(refreshToken: string): Promise<TikTokTokens>;
  revoke(accessToken: string): Promise<void>;
  getUser(accessToken: string): Promise<TikTokUser>;
  /**
   * Consulta videos por id con el token del usuario. TikTok solo devuelve los videos
   * del dueño del token: esto verifica que el clip pertenece a la cuenta conectada.
   * Máximo 20 ids por llamada.
   */
  queryVideos(accessToken: string, videoIds: string[]): Promise<TikTokVideo[]>;
}

export class TikTokApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly logId?: string,
  ) {
    super(message);
    this.name = "TikTokApiError";
  }
}
