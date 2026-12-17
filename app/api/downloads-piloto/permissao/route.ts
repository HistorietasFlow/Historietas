import { obterSnapshotObraPublica } from "../../../../lib/cache/obrasPublicas";
import { downloadsAtivos } from "../../../../lib/downloads-piloto";
import { obraPublicaDeTexto } from "../../../../lib/server/downloads-piloto";
import { criarSupabaseServerClient } from "../../../../lib/supabase/server";
import { erroExigeLimpezaSessaoLocal } from "../../../../lib/supabase/session-recovery.mjs";
import { idObraSupabaseValido } from "../../../../lib/utils";

export const dynamic = "force-dynamic";
const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  "CDN-Cache-Control": "no-store",
  "Vercel-CDN-Cache-Control": "no-store",
  Vary: "Cookie",
};
const responder = (valor: unknown, status = 200) => Response.json(valor, { status, headers });

async function permissao(request: Request, permitido?: boolean) {
  const obraId = new URL(request.url).searchParams.get("obraId") ?? "";
  if (!idObraSupabaseValido(obraId)) return responder({ estado: "parametros_invalidos" }, 400);

  try {
    const cliente = await criarSupabaseServerClient();
    const { data: { user }, error: erroSessao } = await cliente.auth.getUser();
    if (erroSessao && !erroExigeLimpezaSessaoLocal(erroSessao) && erroSessao.status !== 401) throw erroSessao;
    if (!user || erroSessao || user.is_anonymous) return responder({ estado: "sem_sessao" }, 401);

    const { data: obra, error } = await cliente.from("obras")
      .select("slug,formato,publicado,download_offline_permitido")
      .eq("id", obraId).eq("user_id", user.id).maybeSingle();
    if (error) throw error;
    if (!obra) return responder({ estado: "obra_indisponivel" }, 404);

    const conferirElegibilidade = async () => {
      if (!obra.publicado) return false;
      const snapshot = await obterSnapshotObraPublica(obra.slug);
      return Boolean(snapshot && snapshot.obraId === obraId && snapshot.obra.autorId === user.id &&
        obraPublicaDeTexto(snapshot));
    };
    if (permitido === undefined) {
      return responder({
        permitido: obra.download_offline_permitido,
        elegivel: await conferirElegibilidade().catch(() => false),
      });
    }

    const elegivel = permitido ? await conferirElegibilidade() : false;
    if (permitido && !elegivel) return responder({ estado: "obra_inelegivel" }, 409);
    let consulta = cliente.from("obras").update({ download_offline_permitido: permitido })
      .eq("id", obraId).eq("user_id", user.id);
    if (permitido) consulta = consulta.eq("publicado", true).eq("formato", obra.formato).eq("slug", obra.slug);
    const { data: salva, error: erroSalvar } = await consulta.select("download_offline_permitido").maybeSingle();
    if (erroSalvar) throw erroSalvar;
    if (!salva) return responder({ estado: "obra_indisponivel" }, 404);
    return responder({
      permitido: salva.download_offline_permitido,
      elegivel: permitido ? elegivel : await conferirElegibilidade().catch(() => false),
    });
  } catch {
    return responder({ estado: "falha_temporaria" }, 503);
  }
}

export async function GET(request: Request) {
  if (!downloadsAtivos) return responder({ estado: "desativado" }, 404);
  return permissao(request);
}

export async function PUT(request: Request) {
  if (!downloadsAtivos) return responder({ estado: "desativado" }, 404);
  const url = new URL(request.url);
  const origem = `${url.protocol}//${request.headers.get("host") || url.host}`;
  if (request.headers.get("origin") !== origem || request.headers.get("sec-fetch-site") === "cross-site") {
    return responder({ estado: "origem_invalida" }, 403);
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return responder({ estado: "parametros_invalidos" }, 400);
  }
  const dado = await request.json().catch(() => null);
  if (typeof dado?.permitido !== "boolean") return responder({ estado: "parametros_invalidos" }, 400);
  return permissao(request, dado.permitido);
}
