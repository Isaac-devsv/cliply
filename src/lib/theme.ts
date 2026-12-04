/** Tema de color. Se guarda en una cookie para pintarlo en el servidor sin parpadeo. */
export const THEME_COOKIE = "cliply_theme";
export type Theme = "light" | "dark";
export function parseTheme(value: string | undefined | null): Theme {
  return value === "dark" ? "dark" : "light";
}
