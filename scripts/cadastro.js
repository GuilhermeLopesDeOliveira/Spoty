const cadastroForm = document.getElementById("cadastroForm");
const senhaInput = document.getElementById("senha");
const confirmarSenhaInput = document.getElementById("confirmarSenha");
const telefoneInput = document.getElementById("telefone");

// Deixa a primeira letra de cada nome maiúscula
// Ex.: "lucas silva PIRES" -> "Lucas Silva Pires"
function deixarIniciaisMaiusculas(nome) {
  const palavras = nome.trim().split(/\s+/);

  const palavrasFormatadas = palavras.map(function (palavra) {
    const primeiraLetra = palavra.charAt(0).toUpperCase();
    const restante = palavra.slice(1).toLowerCase();
    return primeiraLetra + restante;
  });

  return palavrasFormatadas.join(" ");
}

// Formatar telefone
if (telefoneInput) {
  telefoneInput.addEventListener("input", function () {
    let valor = telefoneInput.value.replace(/\D/g, "");

    if (valor.length > 11) {
      valor = valor.slice(0, 11);
    }

    if (valor.length > 10) {
      valor = valor.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
    } else if (valor.length > 6) {
      valor = valor.replace(/(\d{2})(\d{4})(\d+)/, "($1) $2-$3");
    } else if (valor.length > 2) {
      valor = valor.replace(/(\d{2})(\d+)/, "($1) $2");
    } else if (valor.length > 0) {
      valor = valor.replace(/(\d+)/, "($1");
    }

    telefoneInput.value = valor;
  });
}

// Enviar cadastro
if (cadastroForm) {
  cadastroForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const nomeDigitado = document.getElementById("nome").value.trim();
    const usuario = document.getElementById("usuario").value.trim();
    const email = document.getElementById("email").value.trim();
    const telefone = telefoneInput.value.trim();
    const senha = senhaInput.value;
    const confirmarSenha = confirmarSenhaInput.value;

    // Validações (iguais a antes)
    if (nomeDigitado === "") {
      mostrarToast("Digite seu nome completo.");
      return;
    }

    if (usuario === "") {
      mostrarToast("Escolha um nome de usuário.");
      return;
    }

    if (email === "") {
      mostrarToast("Digite seu e-mail.");
      return;
    }

    if (telefone === "") {
      mostrarToast("Digite seu telefone.");
      return;
    }

    if (senha.length < 6) {
      mostrarToast("Sua senha deve ter pelo menos 6 caracteres.");
      return;
    }

    if (senha !== confirmarSenha) {
      mostrarToast("As senhas não são iguais.");
      confirmarSenhaInput.focus();
      return;
    }

    // Deixa o nome com a primeira letra de cada palavra maiúscula
    const nome = deixarIniciaisMaiusculas(nomeDigitado);

    // Desativa o botão pra pessoa não clicar duas vezes enquanto espera
    const botaoEnviar = cadastroForm.querySelector(".cadastro-btn");
    if (botaoEnviar) botaoEnviar.disabled = true;

    // 1) Confere se o nome de usuário está livre ANTES de criar a conta.
    // (Antes, a conta era criada e só depois descobria-se que o usuário
    // já existia, deixando uma conta "pela metade".)
    const { data: usuarioLivre, error: erroUsuario } = await supabaseClient
      .rpc("usuario_disponivel", { nome_usuario: usuario });

    if (!erroUsuario && usuarioLivre === false) {
      mostrarToast("Esse nome de usuário já está em uso.");
      if (botaoEnviar) botaoEnviar.disabled = false;
      return;
    }

    // 2) Cria o usuário no Supabase Auth (isso cuida de e-mail + senha).
    // Nome, usuário e telefone vão junto em options.data e um gatilho no
    // banco (supabase/schema.sql) cria a linha em "profiles" sozinho.
    // Isso funciona mesmo quando o Supabase pede confirmação de e-mail,
    // caso em que o navegador ainda não tem permissão para gravar no banco.
    const { data, error } = await supabaseClient.auth.signUp({
      email: email,
      password: senha,
      options: {
        data: {
          nome: nome,
          usuario: usuario,
          telefone: telefone
        }
      }
    });

    if (error) {
      // Mensagens mais comuns, traduzidas
      if (error.message.includes("already registered")) {
        mostrarToast("Esse e-mail já possui uma conta. Faça login.");
      } else if (error.message.includes("Database error saving new user")) {
        // O gatilho do banco recusou (ex.: usuário criado por outra pessoa agora mesmo)
        mostrarToast("Esse nome de usuário já está em uso.");
      } else {
        mostrarToast("Não foi possível criar sua conta: " + error.message);
      }
      if (botaoEnviar) botaoEnviar.disabled = false;
      return;
    }

    // Se o Supabase já entregou uma sessão (cadastro sem confirmação de e-mail),
    // a pessoa já está conectada e vai direto para o mapa.
    // Sem sessão (precisa confirmar o e-mail), ela passa pelo login.
    const temSessao = !!data.session;
    const destino = temSessao ? "../index.html" : "login.html";

    mostrarToast(temSessao
      ? `Conta criada! Bem-vindo ao Spoty, ${nome}.`
      : `Conta criada! Confirme seu e-mail e depois faça login, ${nome}.`);

    cadastroForm.reset();

    setTimeout(function () {
      window.location.href = destino;
    }, 1400);
  });
}

