// ==========================================
// SPOTY - MEU PERFIL
// ==========================================
// Só dados pessoais (nome, usuário e telefone).
// E-mail e senha ficam na página "Login e segurança" (seguranca.html),
// que pede a senha atual antes de qualquer troca.

const perfilForm = document.getElementById("perfilForm");
const nomeEditar = document.getElementById("nomeEditar");
const usuarioEditar = document.getElementById("usuarioEditar");
const telefoneEditar = document.getElementById("telefoneEditar");
const botaoSalvar = document.getElementById("salvarPerfil");
const botaoDesfazer = document.getElementById("desfazerPerfil");
const statusPerfil = document.getElementById("statusPerfil");

let contaAtual = null;
let valoresSalvos = null;

// "lucas silva PIRES" -> "Lucas Silva Pires"
function deixarIniciaisMaiusculas(nome) {
  return nome.trim().split(/\s+/).map(function (palavra) {
    return palavra.charAt(0).toUpperCase() + palavra.slice(1).toLowerCase();
  }).join(" ");
}

function formatarTelefone(texto) {
  let valor = texto.replace(/\D/g, "").slice(0, 11);

  if (valor.length > 10) return valor.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
  if (valor.length > 6) return valor.replace(/(\d{2})(\d{4})(\d+)/, "($1) $2-$3");
  if (valor.length > 2) return valor.replace(/(\d{2})(\d+)/, "($1) $2");
  if (valor.length > 0) return "(" + valor;
  return valor;
}

function valoresDoFormulario() {
  return {
    nome: nomeEditar.value.trim(),
    usuario: usuarioEditar.value.trim().replace(/^@/, ""),
    telefone: telefoneEditar.value.trim()
  };
}

function preencher(valores) {
  nomeEditar.value = valores.nome || "";
  usuarioEditar.value = valores.usuario || "";
  telefoneEditar.value = valores.telefone || "";
  atualizarBotoes();
}

// Só deixa salvar quando algo mudou
function atualizarBotoes() {
  if (!valoresSalvos) return;
  const atual = valoresDoFormulario();
  const mudou = atual.nome !== valoresSalvos.nome ||
    atual.usuario !== (valoresSalvos.usuario || "") ||
    atual.telefone !== (valoresSalvos.telefone || "");

  botaoSalvar.disabled = !mudou;
  botaoDesfazer.disabled = !mudou;
  if (mudou) mostrarStatus(statusPerfil, "Alterações não salvas", "pendente");
  else if (statusPerfil.classList.contains("conta-status-pendente")) mostrarStatus(statusPerfil, "");
}

contaPronta.then(function (conta) {
  if (!conta) return;
  contaAtual = conta;
  valoresSalvos = {
    nome: conta.perfil.nome,
    usuario: conta.perfil.usuario || "",
    telefone: conta.perfil.telefone || ""
  };
  preencher(valoresSalvos);
});

telefoneEditar.addEventListener("input", function () {
  telefoneEditar.value = formatarTelefone(telefoneEditar.value);
});

[nomeEditar, usuarioEditar, telefoneEditar].forEach(function (campo) {
  campo.addEventListener("input", atualizarBotoes);
});

botaoDesfazer.addEventListener("click", function () {
  preencher(valoresSalvos);
  mostrarStatus(statusPerfil, "");
});

perfilForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  if (!contaAtual) return;

  const novos = valoresDoFormulario();

  if (novos.nome.length < 2) {
    mostrarToast("Digite seu nome completo.");
    nomeEditar.focus();
    return;
  }

  if (novos.usuario !== valoresSalvos.usuario && !/^[a-zA-Z0-9._]{3,30}$/.test(novos.usuario)) {
    mostrarToast("O nome de usuário deve ter de 3 a 30 letras, números, ponto ou sublinhado.");
    usuarioEditar.focus();
    return;
  }

  if (novos.telefone.replace(/\D/g, "").length < 10) {
    mostrarToast("Digite um telefone com DDD.");
    telefoneEditar.focus();
    return;
  }

  novos.nome = deixarIniciaisMaiusculas(novos.nome);

  botaoSalvar.disabled = true;
  mostrarStatus(statusPerfil, "Salvando...");

  const { error } = await supabaseClient
    .from("profiles")
    .update(novos)
    .eq("id", contaAtual.session.user.id);

  if (error) {
    console.error("Erro ao salvar perfil:", error);
    botaoSalvar.disabled = false;
    if (error.code === "23505") {
      mostrarStatus(statusPerfil, "Esse nome de usuário já está em uso.", "erro");
      usuarioEditar.focus();
    } else {
      mostrarStatus(statusPerfil, "Não foi possível salvar. Tente de novo.", "erro");
    }
    return;
  }

  valoresSalvos = novos;
  contaAtual.perfil = Object.assign({}, contaAtual.perfil, novos);
  preencher(novos);
  atualizarTopoDaConta(contaAtual);
  mostrarStatus(statusPerfil, "✓ Alterações salvas", "ok");
});
