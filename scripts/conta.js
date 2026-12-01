// ==========================================
// SPOTY - ÁREA "MINHA CONTA" (parte comum)
// ==========================================
// Usado pelas páginas "Meu perfil" e "Login e segurança".
// - Exige login (sem login, vai para a tela de entrar)
// - Preenche a faixa do topo com avatar, nome, @usuário e e-mail
// - Mostra o atalho "Painel do dono" só para quem é dono
// As páginas esperam por "contaPronta" antes de usar os dados.

const contaPronta = (async function carregarConta() {
  const { data: { session } } = await supabaseClient.auth.getSession();

  if (!session) {
    window.location.href = "login.html";
    return null;
  }

  const [{ data: perfil }, { data: dono }] = await Promise.all([
    supabaseClient.from("profiles").select("nome, usuario, telefone").eq("id", session.user.id).maybeSingle(),
    supabaseClient.from("donos").select("id").eq("id", session.user.id).maybeSingle()
  ]);

  const conta = {
    session: session,
    perfil: perfil || { nome: session.user.email, usuario: "", telefone: "" },
    ehDono: !!dono
  };

  atualizarTopoDaConta(conta);
  return conta;
})();

function atualizarTopoDaConta(conta) {
  document.getElementById("contaAvatar").textContent = pegarIniciais(conta.perfil.nome);
  document.getElementById("contaNome").textContent = conta.perfil.nome;
  document.getElementById("contaUsuario").textContent = conta.perfil.usuario ? "@" + conta.perfil.usuario : "";
  document.getElementById("contaEmail").textContent = conta.session.user.email;

  const selo = document.getElementById("contaSelo");
  selo.textContent = conta.ehDono ? "Conta de dono" : "Conta de cliente";
  selo.hidden = false;

  document.getElementById("contaMenuDono").hidden = !conta.ehDono;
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
