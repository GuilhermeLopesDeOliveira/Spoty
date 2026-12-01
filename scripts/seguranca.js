// ==========================================
// SPOTY - MEU PERFIL > ABA "LOGIN E SEGURANÇA"
// ==========================================
// Troca de senha e de e-mail, separada do perfil.
// Toda troca pede a SENHA ATUAL: se alguém encontrar o computador
// com a conta aberta, não consegue tomar a conta só com isso.

const senhaForm = document.getElementById("senhaForm");
const emailForm = document.getElementById("emailForm");
let contaSeguranca = null;

contaPronta.then(function (conta) {
  if (!conta) return;
  contaSeguranca = conta;
  document.getElementById("emailAtualSeguranca").textContent = conta.session.user.email;
});

// Confere a senha atual tentando entrar de novo com ela
async function senhaAtualConfere(senha) {
  const { error } = await supabaseClient.auth.signInWithPassword({
    email: contaSeguranca.session.user.email,
    password: senha
  });
  return !error;
}

function limpar(...ids) {
  ids.forEach(function (id) { document.getElementById(id).value = ""; });
}

// ---------- Alterar senha ----------

senhaForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  if (!contaSeguranca) return;

  const atual = document.getElementById("senhaAtual").value;
  const nova = document.getElementById("senhaNova").value;
  const confirmar = document.getElementById("senhaNovaConfirmar").value;

  if (atual === "") {
    mostrarToast("Digite sua senha atual.");
    return;
  }
  if (nova.length < 6) {
    mostrarToast("A nova senha deve ter pelo menos 6 caracteres.");
    return;
  }
  if (nova !== confirmar) {
    mostrarToast("A confirmação não é igual à nova senha.");
    return;
  }
  if (nova === atual) {
    mostrarToast("A nova senha precisa ser diferente da atual.");
    return;
  }

  const botao = senhaForm.querySelector("button[type='submit']");
  botao.disabled = true;

  if (!(await senhaAtualConfere(atual))) {
    botao.disabled = false;
    mostrarToast("Senha atual incorreta.");
    document.getElementById("senhaAtual").focus();
    return;
  }

  const { error } = await supabaseClient.auth.updateUser({ password: nova });
  botao.disabled = false;

  if (error) {
    console.error("Erro ao trocar senha:", error);
    mostrarToast("Não foi possível trocar a senha. Tente uma senha diferente.");
    return;
  }

  limpar("senhaAtual", "senhaNova", "senhaNovaConfirmar");
  mostrarToast("Senha alterada com sucesso!");
});

// ---------- Esqueci a senha atual ----------

document.getElementById("esqueciSenhaAtual").addEventListener("click", async function () {
  if (!contaSeguranca) return;
  const botao = this;
  botao.disabled = true;

  const { error } = await supabaseClient.auth.resetPasswordForEmail(contaSeguranca.session.user.email, {
    redirectTo: new URL("nova-senha.html", window.location.href).href
  });

  botao.disabled = false;
  mostrarToast(error
    ? "Não foi possível enviar agora. Tente de novo em alguns minutos."
    : "Enviamos um link para " + contaSeguranca.session.user.email + " para você criar uma senha nova.");
});

// ---------- Alterar e-mail ----------

emailForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  if (!contaSeguranca) return;

  const campoEmail = document.getElementById("emailNovo");
  const novoEmail = campoEmail.value.trim();
  const senha = document.getElementById("senhaParaEmail").value;

  if (!campoEmail.checkValidity() || novoEmail === "") {
    mostrarToast("Digite um e-mail válido.");
    return;
  }
  if (novoEmail.toLowerCase() === contaSeguranca.session.user.email.toLowerCase()) {
    mostrarToast("Esse já é o seu e-mail atual.");
    return;
  }
  if (senha === "") {
    mostrarToast("Digite sua senha atual para confirmar.");
    return;
  }

  const botao = emailForm.querySelector("button[type='submit']");
  botao.disabled = true;

  if (!(await senhaAtualConfere(senha))) {
    botao.disabled = false;
    mostrarToast("Senha atual incorreta.");
    return;
  }

  const { error } = await supabaseClient.auth.updateUser(
    { email: novoEmail },
    { emailRedirectTo: new URL("editar-informacoes.html#seguranca", window.location.href).href }
  );
  botao.disabled = false;

  if (error) {
    console.error("Erro ao trocar e-mail:", error);
    mostrarToast(error.message.includes("already")
      ? "Esse e-mail já é usado por outra conta."
      : "Não foi possível trocar o e-mail agora.");
    return;
  }

  limpar("emailNovo", "senhaParaEmail");
  mostrarToast("Pronto! Confirme a troca pelo link que enviamos para " + novoEmail + ".");
});
