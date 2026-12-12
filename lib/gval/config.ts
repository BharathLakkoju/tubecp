export function gvalHttpUrl(): string {
  return process.env.GVAL_HTTP_URL?.trim() ?? "";
}

export function hasGval(): boolean {
  return gvalHttpUrl().length > 0;
}
