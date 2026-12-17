import { devices, expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import {
  authorEmail,
  authorPassword,
  destructiveEnabled,
  hasAuthorCredentials,
  hasVisitorCredentials,
  loginAsAuthor,
  loginAsVisitor,
  visitorEmail,
} from "./helpers.mjs";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const optIn = process.env.NEXT_PUBLIC_HISTORIETAS_PASSKEYS === "1";
const nomeEntrar = "Entrar com chave de acesso";
const nomePainel = "Chaves de acesso";
const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices["Pixel 7"];

function exigirLoopback(url) {
  expect(["localhost", "127.0.0.1", "[::1]"]).toContain(new URL(url).hostname);
}

async function abrirChaves(page) {
  await page.goto("/configuracoes");
  const painel = page.getByText(nomePainel, { exact: true });
  await painel.focus();
  await painel.press("Enter");
  await expect(page.getByRole("button", { name: "Cadastrar chave de acesso" })).toBeEnabled();
}

test("login por chave fica oculto quando a integração está desativada", async ({ page, baseURL }) => {
  test.skip(optIn || !destructiveEnabled, "Requer o projeto local com o opt-in desligado.");
  exigirLoopback(baseURL);
  await page.goto("/login");
  await expect(page.getByRole("button", { name: nomeEntrar })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "ENTRAR", exact: true }).last()).toBeVisible();
});

test("configurações ficam sem o gerenciador de chaves quando a integração está desativada", async ({ page, baseURL }) => {
  test.skip(optIn || !destructiveEnabled || !hasAuthorCredentials, "Requer uma conta fictícia e o opt-in desligado.");
  exigirLoopback(baseURL);
  await loginAsAuthor(page);
  await page.goto("/configuracoes");
  await expect(page.getByText("Senha e segurança", { exact: true })).toBeVisible();
  await expect(page.getByText(nomePainel, { exact: true })).toHaveCount(0);
});

for (const [dispositivo, emulacao] of [
  ["desktop", {}],
  ["celular", { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch }],
]) {
  test.describe(`passkey em ${dispositivo}`, () => {
    test.use(emulacao);

    test("cadastra, entra, isola contas e revoga a chave e as sessões separadamente", async ({ page, context, baseURL, browserName }) => {
      test.skip(!optIn || browserName !== "chromium", "Requer o Supabase local com passkeys e Chromium.");
      exigirLoopback(baseURL);
      exigirLoopback(supabaseUrl);
      expect(destructiveEnabled && hasAuthorCredentials && hasVisitorCredentials).toBe(true);

      const cdp = await context.newCDPSession(page);
      await cdp.send("WebAuthn.enable");
      await cdp.send("WebAuthn.addVirtualAuthenticator", { options: {
        protocol: "ctap2",
        transport: "internal",
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        automaticPresenceSimulation: true,
      } });

      await loginAsAuthor(page);
      await abrirChaves(page);
      await expect(page.getByText("Nenhuma chave cadastrada.")).toBeVisible();
      await page.getByRole("button", { name: "Cadastrar chave de acesso" }).click();
      await expect(page.getByText("Chave de acesso cadastrada.")).toBeVisible();
      await expect(page.getByRole("button", { name: /^Remover / })).toHaveCount(1);
      await page.getByRole("button", { name: /^Sair da conta/ }).click();
      await expect(page).toHaveURL(/\/login/);

      await loginAsVisitor(page);
      await abrirChaves(page);
      await expect(page.getByText(visitorEmail, { exact: true })).toBeVisible();
      await expect(page.getByText("Nenhuma chave cadastrada.")).toBeVisible();
      await page.getByRole("button", { name: /^Sair da conta/ }).click();
      await expect(page).toHaveURL(/\/login/);

      await page.goto("/login?redirectTo=%2Fconfiguracoes");
      const entrar = page.getByRole("button", { name: nomeEntrar });
      await entrar.focus();
      await entrar.press("Enter");
      await expect(page).toHaveURL(/\/configuracoes$/);
      await expect(page.getByText(authorEmail, { exact: true })).toBeVisible();
      await abrirChaves(page);
      page.once("dialog", dialog => dialog.accept());
      await page.getByRole("button", { name: /^Remover / }).click();
      await expect(page.getByText("Chave de acesso removida.")).toBeVisible();
      await expect(page.getByText("Nenhuma chave cadastrada.")).toBeVisible();
      await expect(page.getByText(authorEmail, { exact: true })).toBeVisible();

      const outraSessao = createClient(supabaseUrl, key, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const entrada = await outraSessao.auth.signInWithPassword({ email: authorEmail, password: authorPassword });
      expect(entrada.error).toBeNull();
      page.once("dialog", dialog => dialog.accept());
      await page.getByRole("button", { name: "Encerrar todas as sessões" }).click();
      await expect(page).toHaveURL(/\/login/);
      const renovacao = await outraSessao.auth.refreshSession();
      expect(renovacao.data.session).toBeNull();
      expect(renovacao.error).toBeTruthy();

      await page.getByRole("button", { name: nomeEntrar }).click();
      await expect(page.locator("form").getByRole("alert")).toContainText("Não foi possível entrar com a chave de acesso.");
      await expect(page).toHaveURL(/\/login/);
      await loginAsAuthor(page);
    });
  });
}
