// ==========================================
// SPOTY - CRIAR NOVA SENHA
// ==========================================
// A pessoa chega aqui pelo link do e-mail "Esqueci minha senha".
// O Supabase lê o endereço do link e já deixa a pessoa conectada
// (só para poder trocar a senha). Esta tela mostra um de três estados:
// - conferindo o link
// - formulário de nova senha (link válido)
// - aviso de link expirado/já usado, com botão para pedir outro

const estadoCarregando = document.getElementById("estadoCarregando");
const estadoFormulario = document.getElementById("estadoFormulario");
const estadoErro = document.getElementById("estadoErro");
const novaSenhaForm = document.getElementById("novaSenhaForm");

// Guarda o endereço ANTES de o Supabase limpá-lo
const hashOriginal = new URLSearchParams(window.location.hash.substring(1));

function mostrarEstado(qual) {
  estadoCarregando.hidden = qual !== "carregando";
  estadoFormulario.hidden = qual !== "formulario";
  estadoErro.hidden = qual !== "erro";
}

async function conferirLink() {
  // O próprio Supabase avisou que o link é inválido ou expirou
  if (hashOriginal.get("error") || hashOriginal.get("error_code")) {
    mostrarEstado("erro");
    return;
  }

  const { data: { session } } = await supabaseClient.auth.getSession();

  if (!session) {
    // Abriu a página direto, sem vir do e-mail
    document.getElementById("mensagemErro").textContent =
      "Para criar uma nova senha, peça o link na tela de login e abra o e-mail que vamos te enviar.";
    mostrarEstado("erro");
    return;
  }

  document.getElementById("contaEmail").textContent =
    "Conta: " + session.user.email;
  mostrarEstado("formulario");
  document.getElementById("novaSenha").focus();
}

if (novaSenhaForm) {
  novaSenhaForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const senha = document.getElementById("novaSenha").value;
    const confirmar = document.getElementById("confirmarNovaSenha").value;

    if (senha.length < 6) {
      mostrarToast("A senha deve ter pelo menos 6 caracteres.");
      return;
    }

    if (senha !== confirmar) {
      mostrarToast("As senhas não são iguais.");
      document.getElementById("confirmarNovaSenha").focus();
      return;
    }

    const botao = novaSenhaForm.querySelector(".cadastro-btn");
    botao.disabled = true;

    const { error } = await supabaseClient.auth.updateUser({ password: senha });

    if (error) {
      botao.disabled = false;
      console.error("Erro ao trocar a senha:", error);

      if (error.message.includes("different from the old")) {
        mostrarToast("A nova senha precisa ser diferente da antiga.");
      } else if (error.message.toLowerCase().includes("weak") || error.message.includes("pwned")) {
        mostrarToast("Essa senha é fraca ou já apareceu em vazamentos. Escolha outra.");
      } else {
        mostrarToast("Não foi possível salvar a senha. Peça um link novo e tente de novo.");
      }
      return;
    }

    mostrarToast("Senha alterada! Entrando...");

    setTimeout(function () {
      window.location.href = "../index.html";
    }, 1400);
  });
}

conferirLink();
