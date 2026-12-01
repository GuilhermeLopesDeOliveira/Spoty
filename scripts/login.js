// ==========================================
// SPOTY - TELA DE LOGIN
// ==========================================

const loginForm = document.getElementById("loginForm");
const emailLogin = document.getElementById("identificadorLogin");
const senhaLogin = document.getElementById("senhaLogin");

// ==========================================
// PARA ONDE IR DEPOIS DO LOGIN
// ==========================================
// - Veio de um link com ?voltar=virar-dono.html -> volta para lá.
// - Escolheu "Dono" no cadastro mas ainda não preencheu os dados -> virar-dono.html.
// - Qualquer outro caso -> tela inicial.

async function descobrirDestinoAposLogin(usuario) {
  const voltar = new URLSearchParams(window.location.search).get("voltar");

  // Só aceita destinos conhecidos (evita redirecionar para qualquer endereço)
  if (voltar === "virar-dono.html") {
    return voltar;
  }

  const queriaSerDono = usuario && usuario.user_metadata && usuario.user_metadata.tipo_conta === "dono";

  if (queriaSerDono) {
    const { data: dono, error } = await supabaseClient
      .from("donos")
      .select("id")
      .eq("id", usuario.id)
      .maybeSingle();

    // Se deu erro (ex.: tabela ainda não criada), segue para a tela inicial
    if (!error && !dono) {
      return "virar-dono.html";
    }
  }

  return "../index.html";
}

// ==========================================
// ENTRAR
// ==========================================

if (loginForm) {
  loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const email = emailLogin.value.trim();
    const senha = senhaLogin.value;

    if (email === "") {
      mostrarToast("Digite seu e-mail.");
      return;
    }

    if (senha === "") {
      mostrarToast("Digite sua senha.");
      return;
    }

    const botaoEntrar = loginForm.querySelector(".cadastro-btn");
    if (botaoEntrar) botaoEntrar.disabled = true;

    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email: email,
      password: senha
    });

    if (error) {
      mostrarToast("E-mail ou senha incorretos.");
      if (botaoEntrar) botaoEntrar.disabled = false;
      return;
    }

    mostrarToast("Login realizado! Entrando...");

    const destino = await descobrirDestinoAposLogin(data.user);

    setTimeout(function () {
      window.location.href = destino;
    }, 900);
  });
}

// ==========================================
// ESQUECI MINHA SENHA
// ==========================================
// Envia um e-mail com um link. Ao clicar nele, a pessoa entra na conta
// e cai na tela "Editar informações", onde pode criar uma senha nova.
// (No Supabase, o endereço do site precisa estar em
// Authentication > URL Configuration > Redirect URLs.)

const botaoEsqueci = document.getElementById("esqueciSenha");

if (botaoEsqueci) {
  botaoEsqueci.addEventListener("click", async function () {
    const email = emailLogin.value.trim();

    if (email === "" || !emailLogin.checkValidity()) {
      mostrarToast("Digite seu e-mail no campo acima e toque de novo.");
      emailLogin.focus();
      return;
    }

    botaoEsqueci.disabled = true;

    const destino = new URL("editar-informacoes.html", window.location.href).href;
    const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
      redirectTo: destino
    });

    botaoEsqueci.disabled = false;

    if (error) {
      console.error("Erro ao pedir nova senha:", error);
      mostrarToast("Não foi possível enviar agora. Tente de novo em alguns minutos.");
      return;
    }

    // Mesma mensagem exista ou não a conta (não revela quem tem cadastro)
    mostrarToast("Se esse e-mail tiver conta, você vai receber um link para criar uma senha nova.");
  });
}
