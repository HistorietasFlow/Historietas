import { slugRotaObra } from "../../obra/[slug]/lib/obra-public-snapshot";
import { downloadsAtivos } from "../../../lib/downloads-piloto";
import { confirmarRevisaoDownloadPiloto, lerPacoteDownloadPiloto, montarPlanoDownloadPiloto } from "../../../lib/server/downloads-piloto";
import { DownloadExcedeLimite, responderLimiteDownload, responderPacoteDownload } from "../../../lib/server/downloads-piloto-pacote.mjs";
import { criarSupabaseServerClient } from "../../../lib/supabase/server";
import { erroExigeLimpezaSessaoLocal, obterChaveSessaoSupabase } from "../../../lib/supabase/session-recovery.mjs";

export const dynamic = "force-dynamic";
const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  "CDN-Cache-Control": "no-store",
  "Vercel-CDN-Cache-Control": "no-store",
  Vary: "Cookie",
};
const responder = (valor: unknown, status = 200) => Response.json(valor, { status, headers });

export async function GET(request: Request) {
  if (!downloadsAtivos) return responder({ estado: "desativado" }, 404);

  try {
    const cliente = await criarSupabaseServerClient();
    const { data, error } = await cliente.auth.getUser();
    if (error && !erroExigeLimpezaSessaoLocal(error) && error.status !== 401) throw error;
    if (!data.user || error || data.user.is_anonymous) return responder({ estado: "sem_sessao" }, 401);
    const conta = { usuarioId: data.user.id, cookie: obterChaveSessaoSupabase(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "") };
    const params = new URL(request.url).searchParams;
    if (!params.has("slug")) return responder({ estado: "sessao", conta });
    const slug = slugRotaObra(`/obra/${encodeURIComponent(params.get("slug") ?? "")}`);
    if (!slug) return responder({ estado: "parametros_invalidos" }, 400);
    const plano = await montarPlanoDownloadPiloto(cliente, slug);
    if (!plano || (params.get("modo") === "estado" && !(await confirmarRevisaoDownloadPiloto(cliente, plano)))) {
      return responder({ estado: "indisponivel", conta }, 403);
    }
    if (params.get("modo") === "estado") {
      return responder({ estado: "autorizado", conta, id: plano.snapshot.obraId, versao: plano.versao });
    }
    try {
      const obra = await lerPacoteDownloadPiloto(cliente, plano);
      return obra ? responderPacoteDownload(conta, obra, headers) : responder({ estado: "indisponivel", conta }, 403);
    } catch (erro) {
      if (erro instanceof DownloadExcedeLimite) return responderLimiteDownload(conta, headers);
      throw erro;
    }
  } catch {
    return responder({ estado: "falha_temporaria" }, 503);
  }
}
