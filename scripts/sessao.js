// ==========================================
// SPOTY - SESSÃO DO USUÁRIO (cabeçalho)
// ==========================================
// Decide o que aparece no cabeçalho:
// - Ninguém logado -> botões "Criar cadastro" e "Entrar".
// - Alguém logado  -> círculo com as iniciais, que abre "Meu perfil".

async function verificarSessao() {
  const areaDeslogado = document.getElementById("headerActionsDeslogado");
  const avatar = document.getElementById("userMenuLogado");

  if (!areaDeslogado || !avatar) {
    return;
  }

  const { data: { session } } = await supabaseClient.auth.getSession();

  if (!session) {
    areaDeslogado.style.display = "flex";
    avatar.style.display = "none";
    return;
  }

  const { data: perfil } = await supabaseClient
    .from("profiles")
    .select("nome")
    .eq("id", session.user.id)
    .maybeSingle();

  const nome = perfil ? perfil.nome : session.user.email;

  areaDeslogado.style.display = "none";
  avatar.style.display = "flex";
  avatar.textContent = pegarIniciais(nome);
  avatar.title = nome + " — Meu perfil";
}

verificarSessao();
