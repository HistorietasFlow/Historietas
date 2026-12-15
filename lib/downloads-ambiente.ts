const origemProducao = "https://drqqgfxrchnymetmpabd.supabase.co";

export function habilitarDownloadsNoBuild(ambiente: NodeJS.ProcessEnv) {
  const supabaseUrl = ambiente.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  if (ambiente.VERCEL) {
    return ambiente.VERCEL === "1" &&
      ambiente.VERCEL_ENV === "production" &&
      ambiente.VERCEL_GIT_COMMIT_REF === "main" &&
      ambiente.HISTORIETAS_DOWNLOADS_PRODUCAO === "1" &&
      (supabaseUrl === origemProducao || supabaseUrl === origemProducao + "/");
  }
  if (ambiente.NEXT_PUBLIC_HISTORIETAS_DOWNLOADS_LOCAL !== "1") return false;
  try {
    const url = new URL(supabaseUrl);
    return ["http:", "https:"].includes(url.protocol) &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
      url.href === url.origin + "/";
  } catch {
    return false;
  }
}
