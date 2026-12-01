// ==========================================
// SPOTY - TELA DE LOGIN
// ==========================================

const loginForm = document.getElementById("loginForm");
const emailLogin = document.getElementById("identificadorLogin");
const senhaLogin = document.getElementById("senhaLogin");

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

    const destino = "../index.html";

    setTimeout(function () {
      window.location.href = destino;
    }, 900);
  });
}

// ==========================================
// ESQUECI MINHA SENHA
// ==========================================
// Envia um e-mail com um link. Ao clicar nele, a pessoa entra na conta
// e cai na tela "Criar nova senha" (nova-senha.html).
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

    const destino = new URL("nova-senha.html", window.location.href).href;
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
