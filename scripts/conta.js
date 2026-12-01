// ==========================================
// SPOTY - MEU PERFIL (parte comum)
// ==========================================
// - Exige login (sem login, vai para a tela de entrar)
// - Preenche o topo com avatar, nome, @usuário e e-mail
// - Controla as abas "Dados pessoais" e "Login e segurança"
//   (o endereço editar-informacoes.html#seguranca abre direto na segunda)
// As outras partes da página esperam por "contaPronta" antes de usar os dados.

const contaPronta = (async function carregarConta() {
  const { data: { session } } = await supabaseClient.auth.getSession();

  if (!session) {
    window.location.href = "login.html";
    return null;
  }

  const { data: perfil } = await supabaseClient
    .from("profiles")
    .select("nome, usuario, telefone")
    .eq("id", session.user.id)
    .maybeSingle();

  const conta = {
    session: session,
    perfil: perfil || { nome: session.user.email, usuario: "", telefone: "" }
  };

  atualizarTopoDaConta(conta);
  return conta;
})();

function atualizarTopoDaConta(conta) {
  document.getElementById("contaAvatar").textContent = pegarIniciais(conta.perfil.nome);
  document.getElementById("contaNome").textContent = conta.perfil.nome;
  document.getElementById("contaUsuario").textContent = conta.perfil.usuario ? "@" + conta.perfil.usuario : "";
  document.getElementById("contaEmail").textContent = conta.session.user.email;
}

async function sairDaConta() {
  await supabaseClient.auth.signOut();
  window.location.href = "../index.html";
}

// Mostra uma mensagem curta ao lado dos botões (ex.: "Salvo")
function mostrarStatus(elemento, texto, tipo) {
  if (!elemento) return;
  elemento.textContent = texto;
  elemento.className = "conta-status" + (tipo ? " conta-status-" + tipo : "");
}

// ------------------------------------------
// ABAS
// ------------------------------------------

const abas = {
  dados: { botao: document.getElementById("abaDados"), painel: document.getElementById("painelDados") },
  seguranca: { botao: document.getElementById("abaSeguranca"), painel: document.getElementById("seguranca") }
};

function abrirAba(nome, focar) {
  Object.keys(abas).forEach(function (chave) {
    const ativa = chave === nome;
    abas[chave].botao.classList.toggle("ativo", ativa);
    abas[chave].botao.setAttribute("aria-selected", ativa ? "true" : "false");
    abas[chave].painel.hidden = !ativa;
  });

  // Guarda a aba no endereço (assim "voltar" e links funcionam)
  const hash = nome === "seguranca" ? "#seguranca" : "";
  if (window.location.hash !== hash) {
    history.replaceState(null, "", window.location.pathname + window.location.search + hash);
  }

  if (focar && nome === "seguranca") {
    // Espera a página terminar de carregar, senão o foco se perde
    const focarSenha = function () { document.getElementById("senhaAtual").focus(); };
    if (document.readyState === "complete") focarSenha();
    else window.addEventListener("load", focarSenha, { once: true });
  }
}

abas.dados.botao.addEventListener("click", function () { abrirAba("dados"); });
abas.seguranca.botao.addEventListener("click", function () { abrirAba("seguranca"); });

// Setas do teclado trocam de aba (padrão de acessibilidade para abas)
document.querySelector(".conta-abas").addEventListener("keydown", function (e) {
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  const proxima = abas.dados.painel.hidden ? "dados" : "seguranca";
  abrirAba(proxima);
  abas[proxima].botao.focus();
});

// Chegou por um link para alterar a senha: abre direto em "Login e segurança"
if (window.location.hash === "#seguranca") {
  abrirAba("seguranca", true);
}
window.addEventListener("hashchange", function () {
  abrirAba(window.location.hash === "#seguranca" ? "seguranca" : "dados", window.location.hash === "#seguranca");
});
