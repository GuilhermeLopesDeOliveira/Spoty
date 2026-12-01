// ==========================================
// SPOTY - CARROSSEL DE DEPOIMENTOS
// ==========================================
// - Busca os depoimentos na tabela "feedbacks" do Supabase.
// - Mostra numa faixa que rola para o lado (com o dedo ou pelas setas).
// - Usuário logado pode publicar, editar ou excluir o PRÓPRIO depoimento.
// Tudo fica dentro de uma função para não conflitar com as variáveis
// dos outros scripts (script.js, sessao.js).

(function () {
  const trilho = document.getElementById("depoimentosTrilho");
  const carrossel = document.getElementById("depoimentosCarrossel");

  // Se a página não tiver o carrossel, não faz nada
  if (!trilho || !carrossel) {
    return;
  }

  // Mesmo caminho dos botões "Entrar" do index.html
  const PAGINA_LOGIN = "html/login.html";

  let depoimentosAtuais = [];

  // ---------- Funções de apoio ----------

  function pegarIniciais(nome) {
    const partes = nome.trim().split(/\s+/);
    if (partes.length === 1) {
      return partes[0].substring(0, 2).toUpperCase();
    }
    return (partes[0].charAt(0) + partes[partes.length - 1].charAt(0)).toUpperCase();
  }

  // "Marina Alves Souza" -> "Marina S." (protege a privacidade na página pública)
  function nomeParaExibir(nome) {
    const partes = nome.trim().split(/\s+/);
    if (partes.length === 1) {
      return partes[0];
    }
    return partes[0] + " " + partes[partes.length - 1].charAt(0).toUpperCase() + ".";
  }

  function estrelas(nota) {
    return "★".repeat(nota) + "☆".repeat(5 - nota);
  }

  // Monta um card. Usa textContent (e não innerHTML) para que ninguém
  // consiga injetar código na página através de um depoimento.
  function criarCard(dep) {
    const card = document.createElement("article");
    card.className = "depoimento";

    const topo = document.createElement("div");
    topo.className = "depoimento-topo";

    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.textContent = pegarIniciais(dep.nome);

    const dados = document.createElement("div");
    const nome = document.createElement("strong");
    nome.textContent = nomeParaExibir(dep.nome);
    dados.appendChild(nome);

    if (dep.cidade) {
      const cidade = document.createElement("span");
      cidade.textContent = dep.cidade;
      dados.appendChild(cidade);
    }

    topo.appendChild(avatar);
    topo.appendChild(dados);

    const stars = document.createElement("div");
    stars.className = "stars";
    stars.setAttribute("aria-label", "Nota " + dep.nota + " de 5");
    stars.textContent = estrelas(dep.nota);

    const texto = document.createElement("p");
    texto.textContent = "\u201C" + dep.mensagem + "\u201D";

    card.appendChild(topo);
    card.appendChild(stars);
    card.appendChild(texto);

    return card;
  }

  // ---------- Faixa de depoimentos (rola com o dedo ou pelas setas) ----------

  const janela = carrossel.querySelector(".depoimentos-janela");
  const setaAnterior = document.getElementById("carrosselAnterior");
  const setaProximo = document.getElementById("carrosselProximo");

  // As setas só aparecem quando há mais depoimentos do que cabem na tela
  function atualizarSetas() {
    const sobra = janela.scrollWidth - janela.clientWidth;
    const temMais = sobra > 4;
    setaAnterior.hidden = !temMais;
    setaProximo.hidden = !temMais;
    setaAnterior.disabled = janela.scrollLeft <= 4;
    setaProximo.disabled = janela.scrollLeft >= sobra - 4;
  }

  function rolar(direcao) {
    const cartao = trilho.querySelector(".depoimento");
    const passo = cartao ? cartao.getBoundingClientRect().width + 16 : janela.clientWidth * 0.8;
    janela.scrollBy({ left: direcao * passo, behavior: "smooth" });
  }

  setaProximo.addEventListener("click", function () { rolar(1); });
  setaAnterior.addEventListener("click", function () { rolar(-1); });
  janela.addEventListener("scroll", atualizarSetas, { passive: true });
  window.addEventListener("resize", atualizarSetas);

  function montarCarrossel(lista) {
    trilho.innerHTML = "";

    if (lista.length === 0) {
      const aviso = document.createElement("p");
      aviso.className = "depoimentos-vazio";
      aviso.textContent = "Ainda não há depoimentos. Use o Spoty e seja o primeiro a contar como foi.";
      trilho.appendChild(aviso);
    } else {
      lista.forEach(function (dep) { trilho.appendChild(criarCard(dep)); });
    }
    janela.scrollLeft = 0;
    atualizarSetas();
  }

  async function carregarDepoimentos() {
    try {
      const { data, error } = await supabaseClient
        .from("feedbacks")
        .select("nome, cidade, nota, mensagem")
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) {
        throw error;
      }
      depoimentosAtuais = data || [];
    } catch (erro) {
      console.error("Erro ao carregar depoimentos:", erro);
      depoimentosAtuais = [];
    }
    montarCarrossel(depoimentosAtuais);
  }
  // ---------- Formulário "Deixar meu depoimento" ----------
  const botaoAbrir = document.getElementById("feedbackAbrir");
  const form = document.getElementById("feedbackForm");
  const campoCidade = document.getElementById("feedbackCidade");
  const campoMensagem = document.getElementById("feedbackMensagem");
  const contador = document.getElementById("feedbackContador");
  const botaoCancelar = document.getElementById("feedbackCancelar");
  const botaoExcluir = document.getElementById("feedbackExcluir");
  const botoesNota = document.querySelectorAll(".feedback-nota button");
  let notaEscolhida = 0;
  let usuarioAtual = null;
  let jaTemDepoimento = false;
  function avisar(mensagem) {
    if (typeof mostrarToast === "function") {
      mostrarToast(mensagem);
    } else {
      alert(mensagem);
    }
  }
  function marcarNota(nota) {
    notaEscolhida = nota;
    botoesNota.forEach(function (botao) {
      const valor = Number(botao.dataset.nota);
      botao.classList.toggle("ativa", valor <= nota);
      botao.setAttribute("aria-checked", valor === nota ? "true" : "false");
    });
  }
  function atualizarContador() {
    contador.textContent = campoMensagem.value.length + "/280";
  }
  async function carregarMeuDepoimento() {
    jaTemDepoimento = false;
    if (!usuarioAtual) {
      return;
    }
    const { data } = await supabaseClient
      .from("feedbacks")
      .select("cidade, nota, mensagem")
      .eq("user_id", usuarioAtual.id)
      .maybeSingle();
    if (data) {
      jaTemDepoimento = true;
      campoCidade.value = data.cidade || "";
      campoMensagem.value = data.mensagem;
      marcarNota(data.nota);
      atualizarContador();
    }
    botaoAbrir.textContent = jaTemDepoimento ? "Editar meu depoimento" : "Deixar meu depoimento";
    botaoExcluir.hidden = !jaTemDepoimento;
  }
  async function atualizarEstadoDoUsuario() {
    const { data: { session } } = await supabaseClient.auth.getSession();
    usuarioAtual = session ? session.user : null;
    if (!usuarioAtual) {
      form.hidden = true;
      form.reset();
      marcarNota(0);
      atualizarContador();
      botaoAbrir.textContent = "Entre para deixar seu depoimento";
      botaoExcluir.hidden = true;
      return;
    }
    await carregarMeuDepoimento();
  }
  if (botaoAbrir && form) {
    botaoAbrir.addEventListener("click", function () {
      if (!usuarioAtual) {
        window.location.href = PAGINA_LOGIN;
        return;
      }
      form.hidden = !form.hidden;
      if (!form.hidden) {
        campoMensagem.focus();
      }
    });
    botoesNota.forEach(function (botao) {
      botao.addEventListener("click", function () {
        marcarNota(Number(botao.dataset.nota));
      });
    });
    campoMensagem.addEventListener("input", atualizarContador);
    botaoCancelar.addEventListener("click", function () {
      form.hidden = true;
    });
    botaoExcluir.addEventListener("click", async function () {
      if (!usuarioAtual || !confirm("Excluir seu depoimento?")) {
        return;
      }
      const { error } = await supabaseClient
        .from("feedbacks")
        .delete()
        .eq("user_id", usuarioAtual.id);
      if (error) {
        avisar("Não foi possível excluir agora. Tente novamente.");
        return;
      }
      form.reset();
      marcarNota(0);
      atualizarContador();
      form.hidden = true;
      avisar("Depoimento excluído.");
      await atualizarEstadoDoUsuario();
      await carregarDepoimentos();
    });
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (!usuarioAtual) {
        window.location.href = PAGINA_LOGIN;
        return;
      }
      const mensagem = campoMensagem.value.trim();
      const cidade = campoCidade.value.trim();
      if (notaEscolhida < 1) {
        avisar("Escolha uma nota de 1 a 5 estrelas.");
        return;
      }
      if (mensagem.length < 10) {
        avisar("Escreva pelo menos 10 caracteres no depoimento.");
        return;
      }
      const botaoPublicar = form.querySelector("button[type='submit']");
      if (botaoPublicar) botaoPublicar.disabled = true;
      const { error } = await supabaseClient
        .from("feedbacks")
        .upsert(
          {
            user_id: usuarioAtual.id,
            nota: notaEscolhida,
            mensagem: mensagem,
            cidade: cidade === "" ? null : cidade
          },
          { onConflict: "user_id" }
        );
      if (botaoPublicar) botaoPublicar.disabled = false;
      if (error) {
        console.error("Erro ao salvar depoimento:", error);
        avisar("Não foi possível publicar seu depoimento agora.");
        return;
      }
      avisar("Obrigado! Seu depoimento foi publicado.");
      form.hidden = true;
      await atualizarEstadoDoUsuario();
      await carregarDepoimentos();
    });
    supabaseClient.auth.onAuthStateChange(function () {
      setTimeout(atualizarEstadoDoUsuario, 0);
    });
    atualizarEstadoDoUsuario();
  }
  carregarDepoimentos();
})();
