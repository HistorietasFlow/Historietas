export const LIMITE_DOWNLOAD_BYTES = 4_000_000;

export class DownloadExcedeLimite extends Error {}

export function responderLimiteDownload(conta, headers) {
  return Response.json({
    estado: "limite_excedido",
    conta,
    limiteBytes: LIMITE_DOWNLOAD_BYTES,
  }, { status: 413, headers });
}

export function responderPacoteDownload(conta, obra, headers) {
  const corpo = JSON.stringify({ estado: "completo", conta, obra });
  if (Buffer.byteLength(corpo) > LIMITE_DOWNLOAD_BYTES) {
    return responderLimiteDownload(conta, headers);
  }
  return new Response(corpo, {
    headers: { ...headers, "Content-Type": "application/json" },
  });
}
