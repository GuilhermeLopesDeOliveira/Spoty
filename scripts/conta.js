// ==========================================
// SPOTY - MEU PERFIL (parte comum)
// ==========================================
// - Exige login (sem login, vai para a tela de entrar)
// - Preenche o topo com avatar, nome, @usuário e e-mail
// - Controla as abas "Dados pessoais", "Login e segurança" e "Meus depoimentos"
//   (#seguranca e #depoimentos no endereço abrem direto na aba certa)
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
  seguranca: { botao: document.getElementById("abaSeguranca"), painel: document.getElementById("seguranca") },
  depoimentos: { botao: document.getElementById("abaDepoimentos"), painel: document.getElementById("depoimentos") }
};
const ordemDasAbas = ["dados", "seguranca", "depoimentos"];

function abaDoEndereco() {
  const nome = window.location.hash.replace("#", "");
  return abas[nome] && nome !== "dados" ? nome : "dados";
}

function abrirAba(nome, focar) {
  ordemDasAbas.forEach(function (chave) {
    const ativa = chave === nome;
    abas[chave].botao.classList.toggle("ativo", ativa);
    abas[chave].botao.setAttribute("aria-selected", ativa ? "true" : "false");
    abas[chave].botao.tabIndex = ativa ? 0 : -1;
    abas[chave].painel.hidden = !ativa;
  });

  // Guarda a aba no endereço (assim "voltar" e links funcionam)
  const hash = nome === "dados" ? "" : "#" + nome;
  if (window.location.hash !== hash) {
    history.replaceState(null, "", window.location.pathname + window.location.search + hash);
  }

  document.dispatchEvent(new CustomEvent("abaAberta", { detail: nome }));

  if (focar && nome === "seguranca") {
    // Espera a página terminar de carregar, senão o foco se perde
    const focarSenha = function () { document.getElementById("senhaAtual").focus(); };
    if (document.readyState === "complete") focarSenha();
    else window.addEventListener("load", focarSenha, { once: true });
  }
}

ordemDasAbas.forEach(function (nome) {
  abas[nome].botao.addEventListener("click", function () { abrirAba(nome); });
});

// Setas do teclado trocam de aba (padrão de acessibilidade para abas)
document.querySelector(".conta-abas").addEventListener("keydown", function (e) {
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  const atual = ordemDasAbas.findIndex(function (n) { return !abas[n].painel.hidden; });
  const passo = e.key === "ArrowRight" ? 1 : -1;
  const proxima = ordemDasAbas[(atual + passo + ordemDasAbas.length) % ordemDasAbas.length];
  abrirAba(proxima);
  abas[proxima].botao.focus();
});

// Chegou por um link (alterar senha, meus depoimentos): abre direto na aba
if (abaDoEndereco() !== "dados") {
  abrirAba(abaDoEndereco(), true);
}
window.addEventListener("hashchange", function () {
  abrirAba(abaDoEndereco(), true);
});
