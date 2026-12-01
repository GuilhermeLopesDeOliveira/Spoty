// ==========================================
// SPOTY - TELA DE USUÁRIO CONECTADO
// ==========================================

// ==========================================
// CARREGA O USUÁRIO LOGADO E MOSTRA OS DADOS
// ==========================================

async function carregarUsuarioConectado() {
  const { data: { session } } = await supabaseClient.auth.getSession();

  // Se ninguém estiver conectado, volta para a tela de login
  if (!session) {
    window.location.href = "login.html";
    return;
  }

  const { data: perfil } = await supabaseClient
    .from("profiles")
    .select("nome")
    .eq("id", session.user.id)
    .maybeSingle();

  const nome = perfil ? perfil.nome : session.user.email;
  const primeiroNome = nome.split(" ")[0];
  const iniciais = pegarIniciais(nome);

  document.getElementById("nomeUsuario").textContent = primeiroNome;
  document.getElementById("dadoNome").textContent = nome;
  document.getElementById("dadoEmail").textContent = session.user.email;

  document.getElementById("avatarBotao").textContent = iniciais;
  document.getElementById("avatarGrande").textContent = iniciais;
  document.getElementById("dropdownNome").textContent = nome;
  document.getElementById("dropdownEmail").textContent = session.user.email;
}

carregarUsuarioConectado();

// ==========================================
// ABRIR / FECHAR O MENU DO USUÁRIO
// ==========================================

function alternarMenuUsuario() {
  document.getElementById("userDropdown").classList.toggle("aberto");
}

// Fecha o menu se o usuário clicar em qualquer lugar fora dele
document.addEventListener("click", function (event) {
  const menu = document.querySelector(".user-menu");
  const dropdown = document.getElementById("userDropdown");

  if (menu && dropdown && !menu.contains(event.target)) {
    dropdown.classList.remove("aberto");
  }
});

// ==========================================
// SAIR (LOGOUT)
// ==========================================

async function sair() {
  await supabaseClient.auth.signOut();

  mostrarToast("Você saiu da sua conta.");

  // Volta para a tela de login
  setTimeout(function () {
    window.location.href = "login.html";
  }, 900);
}
