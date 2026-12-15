# Piloto local de Downloads

Use uma cópia descartável do Historietas com Node.js 22, Docker e Supabase CLI
2.116.0. O piloto é habilitado no build por
`NEXT_PUBLIC_HISTORIETAS_DOWNLOADS_LOCAL=1` e exige Supabase em loopback.
Inicie a instância descartável com as migrations da branch e prepare as
duas contas e as quatro obras de teste. A Conta A pode alterar a permissão
por obra. A Conta B tem acesso de leitura a obras públicas elegíveis.

## Iniciar no notebook Windows

Em uma cópia dedicada ao teste, com o Docker aberto, execute no PowerShell:

```powershell
npm.cmd ci
supabase init
Copy-Item qa/integration/supabase/20260826000637_normalizar_acl_baseline_local.sql supabase/migrations/
supabase start
$pilotDir = Join-Path ([IO.Path]::GetTempPath()) ("historietas-downloads-" + [guid]::NewGuid())
New-Item -ItemType Directory $pilotDir | Out-Null
```

Antes de executar o script de fixtures, obtenha o ambiente com
`supabase status -o env`. Use `API_URL` para `SUPABASE_TEST_URL`, `ANON_KEY`
para `SUPABASE_TEST_PUBLIC_KEY` e `SERVICE_ROLE_KEY` para
`SUPABASE_TEST_SECRET_KEY`. O trecho abaixo lê essas variáveis diretamente
da instância descartável.

```powershell
$supabaseEnv = @{}
supabase status -o env | ForEach-Object {
  if ($_ -match '^([A-Z0-9_]+)="?(.*?)"?$') { $supabaseEnv[$Matches[1]] = $Matches[2] }
}
$env:SUPABASE_TEST_URL = $supabaseEnv['API_URL'] -replace '127\.0\.0\.1','localhost'
$env:SUPABASE_TEST_PUBLIC_KEY = $supabaseEnv['ANON_KEY']
$env:SUPABASE_TEST_SECRET_KEY = $supabaseEnv['SERVICE_ROLE_KEY']
node qa/scripts/preparar-downloads-piloto.mjs $pilotDir
$arquivo = Join-Path $pilotDir 'downloads-piloto.env'
Get-Content $arquivo | Select-String '^E2E_DOWNLOADS_[AB]_(EMAIL|SENHA)='
node "--env-file=$arquivo" node_modules/next/dist/bin/next build --webpack
node "--env-file=$arquivo" node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3000
```

As credenciais exibidas pertencem às contas fictícias. Copie a senha da
conta desejada para o formulário do site. As mesmas credenciais ficam no
arquivo `downloads-piloto.env` dentro do diretório temporário.

## Desktop e Android físico

1. No desktop, abra [http://localhost:3000](http://localhost:3000). Instale o
   Historietas pelo menu do Chrome, se a opção estiver disponível. Entre com a Conta A.
2. No Android, conecte o USB, habilite a depuração e aceite o pareamento. No
   notebook, execute `adb reverse tcp:3000 tcp:3000` e
   `adb reverse tcp:54321 tcp:54321`. Troque `54321` pela porta de `API_URL`
   se o Supabase local usar outra. Abra o mesmo endereço no Chrome do celular,
   instale o PWA e entre com a Conta A.
   [Encaminhamento USB no Android](https://developer.android.com/develop/ui/views/layout/webapps/access-local-server).
3. Abra **O farol do piloto** em `/obra/farol-piloto` e acione **Baixar para ler offline**.
   Aguarde a confirmação e confira o tamanho.
4. No Android, desconecte o USB, ative o modo avião e confira que o Wi-Fi ficou
   desligado. Feche o Historietas pela lista de apps recentes e abra-o pelo
   ícone instalado. No desktop, desligue a rede e também encerre o servidor
   local, pois o endereço em loopback continua acessível sem internet.
5. Abra **Ler offline**, role o capítulo **Farol**, avance para **Travessia** e
   confirme que só há dois capítulos publicados. Volte aos Downloads, apague a
   cópia e reabra o app ainda offline. A lista da Conta A deve ficar vazia.
6. Reinicie o servidor quando necessário e restaure a conexão. Refaça o
   download e saia da Conta A. Entre com a Conta B. A sua lista deve estar
   vazia, inclusive ao voltar ao modo avião.
7. Para interromper uma transferência, use limitação de rede no DevTools e
   cancele antes da conclusão. A obra só pode aparecer como disponível depois
   de terminar. Em uma transferência nova, restaurar a conexão deve permitir baixar de novo.
8. No celular, baixe **O farol do piloto** com a Conta B e deixe o aparelho
   offline. No notebook, entre com a Conta A, abra **Editar obra** e desmarque
   **Permitir download para leitura offline**. Depois de reconectar o celular,
   o texto baixado deve desaparecer e o item deve mostrar **Download
   indisponível**. Marque a opção novamente para restaurar a permissão da
   obra de teste.

Ao encerrar, feche o servidor e limpe os dados de `localhost:3000` no perfil
de teste. Remova os encaminhamentos do Android com `adb reverse --remove`
para cada porta. Na instância criada para o piloto, use `supabase stop --no-backup`
para descartar o banco.

## Critérios técnicos

- O cache do service worker guarda a tela de Downloads, seu CSS e seus módulos
  estáticos. O fallback de navegação atende o endereço inicial do PWA e
  `/downloads`. As respostas da API e os capítulos ficam fora desse cache.
- O tamanho exibido vem dos bytes UTF-8 do pacote de leitura. A cópia entra no
  IndexedDB em uma transação após receber o pacote inteiro.
- A resposta completa de download tem limite de 4 MB decimais, contando o
  JSON e os capítulos. Acima desse limite, a API retorna 413 e a tela exibe
  um aviso. A cópia só é gravada após uma resposta completa e bem-sucedida.
- A leitura offline requer a sessão já confirmada no navegador. Sair ou trocar
  de conta esconde a cópia anterior. Em modo avião a sessão e a permissão do
  autor só podem ser reavaliadas quando a conexão voltar. O navegador pode
  remover seu próprio armazenamento.
- Uma versão nova exige atualizar o download. Uma negativa confirmada elimina
  os textos da cópia. Uma falha temporária conserva a última cópia disponível.
- A permissão começa desligada para cada obra. A edição exige que a sessão
  pertença ao autor. Para liberar, a obra deve ser pública e ter apenas
  capítulos publicados de texto. O autor pode revogar a opção mesmo após
  despublicar a obra.
- Para repetir a automação com o servidor local em execução, instale as
  dependências de `qa` e o Chromium do Playwright. Execute
  `node --env-file=<downloads-piloto.env> qa/node_modules/@playwright/test/cli.js test --config qa/playwright.config.mjs downloads-piloto`
  com `E2E_BASE_URL=http://localhost:3000` e `E2E_SERVER_EXTERNALLY_MANAGED=true`.
  Os testes da falha de cota injetam `QuotaExceededError`. O teste de
  compatibilidade móvel em Chromium usa um perfil emulado.
