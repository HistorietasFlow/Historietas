import { useSyncExternalStore } from "react";
import { passkeysHabilitadas } from "./client";

function navegadorAceitaPasskeys() {
  return passkeysHabilitadas && window.isSecureContext &&
    typeof window.PublicKeyCredential === "function" &&
    typeof navigator.credentials?.create === "function" &&
    typeof navigator.credentials?.get === "function";
}

// O suporte a WebAuthn só pode ser determinado no navegador.
const semAssinatura = () => () => {};
const indisponivelNoServidor = () => false;

export function usePasskeysDisponiveis() {
  return useSyncExternalStore(semAssinatura, navegadorAceitaPasskeys, indisponivelNoServidor);
}
