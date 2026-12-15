"use client";

import { useEffect } from "react";
import Script from "next/script";
import { downloadsPilotoAtivo } from "../lib/downloads-piloto";

export default function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") {
      return;
    }

    if (!("serviceWorker" in navigator)) {
      return;
    }

    const registrar = () => {
      void navigator.serviceWorker
        .register(downloadsPilotoAtivo ? "/sw.js?downloads=1" : "/sw.js", { scope: "/" })
        .catch((error) => {
          console.error("Falha ao registrar o service worker do HISTORIETAS:", error);
        });
    };

    if (document.readyState === "complete") {
      registrar();
      return;
    }

    window.addEventListener("load", registrar, { once: true });

    return () => {
      window.removeEventListener("load", registrar);
    };
  }, []);

  return downloadsPilotoAtivo ? <Script src="/downloads-offline/reconexao.mjs" type="module" /> : null;
}
