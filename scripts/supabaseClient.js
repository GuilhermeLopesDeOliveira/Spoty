// ==========================================
// SPOTY - Conexão com o Supabase
// Esse arquivo só cria a "ligação" com o banco de dados.
// Os outros arquivos (cadastro.js, login.js, sessao.js) usam
// a variável "supabaseClient" criada aqui.
// ==========================================

// ------------------------------------------
// LINK DE "ESQUECI MINHA SENHA"
// ------------------------------------------
// O link do e-mail volta para o site com "#...type=recovery" no endereço
// (ou com "#error=..." se o link expirou). Não importa em qual página ele
// caia: aqui a pessoa é levada para a tela "Criar nova senha", ANTES de o
// Supabase ler o endereço. Assim ninguém fica perdido numa página qualquer.
(function levarParaNovaSenha() {
  const hash = window.location.hash;
  const ehRecuperacao = hash.includes("type=recovery");
  const ehErroDeLink = hash.includes("error_code=") || hash.includes("error=access_denied");
  const jaEstaNaTela = window.location.pathname.endsWith("/nova-senha.html");

  if ((ehRecuperacao || ehErroDeLink) && !jaEstaNaTela) {
    const dentroDaPastaHtml = window.location.pathname.includes("/html/");
    const destino = (dentroDaPastaHtml ? "" : "html/") + "nova-senha.html";
    window.location.replace(destino + hash);
  }
})();

// Endereço do projeto e chave pública (anon). A chave pode ficar aqui:
// quem protege os dados são as regras de RLS do banco.
const SUPABASE_URL = "https://gboxgtwffoqlqfatqxik.supabase.co";
const SUPABASE_CHAVE_PUBLICA = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imdib3hndHdmZm9xbHFmYXRxeGlrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk1ODg5ODQsImV4cCI6MjEwNTE2NDk4NH0.6fjsNoqRIIeH0esXcAAuYSHsTIeB22wyMjdb_sod1Do";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA);
