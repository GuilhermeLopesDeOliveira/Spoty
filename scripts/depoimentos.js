// ==========================================
// SPOTY - CARROSSEL DE DEPOIMENTOS
// ==========================================
// - Busca os depoimentos na tabela "feedbacks" do Supabase.
// - Mostra num carrossel que gira sozinho e só para com o mouse em cima.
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
    const partes = (nome || "Usuário Spoty").trim().split(/\s+/);
    if (partes.length === 1) {
      return partes[0].substring(0, 2).toUpperCase();
    }
    return (partes[0].charAt(0) + partes[partes.length - 1].charAt(0)).toUpperCase();
  }

  // "Marina Alves Souza" -> "Marina S." (protege a privacidade na página pública)
  function nomeParaExibir(nome) {
    const partes = (nome || "Usuário Spoty").trim().split(/\s+/);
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

  // ---------- Carrossel que gira sozinho ----------
  // Os cartões andam devagar para o lado o tempo todo e voltam ao começo
  // sem "pulo". Para isso a lista é repetida até encher a tela e depois
  // copiada mais uma vez: quando a faixa chega ao fim da primeira volta,
  // ela volta ao início, que é idêntico ao que está na tela.
  // Só para enquanto o mouse está em cima (ou enquanto o dedo está tocando,
  // no celular) e quando a aba do navegador está escondida.

  const janela = carrossel.querySelector(".depoimentos-janela");
  const VELOCIDADE = 40; // pixels por segundo

  let larguraDaVolta = 0;
  let posicao = 0;
  let ultimoQuadro = null;
  let quadro = null;
  let mouseEmCima = false;
  let tocando = false;

  function girar(agora) {
    quadro = requestAnimationFrame(girar);
    const passou = ultimoQuadro === null ? 0 : Math.min(agora - ultimoQuadro, 100);
    ultimoQuadro = agora;

    if (larguraDaVolta <= 0 || mouseEmCima || tocando || document.hidden) {
      posicao = janela.scrollLeft;
      return;
    }

    // Se a pessoa arrastou a faixa, continua de onde ela parou
    if (Math.abs(janela.scrollLeft - posicao) > 2) posicao = janela.scrollLeft;

    posicao += (VELOCIDADE * passou) / 1000;
    while (posicao >= larguraDaVolta) posicao -= larguraDaVolta;
    janela.scrollLeft = posicao;
  }

  carrossel.addEventListener("mouseenter", function () { mouseEmCima = true; });
  carrossel.addEventListener("mouseleave", function () { mouseEmCima = false; });
  janela.addEventListener("touchstart", function () { tocando = true; }, { passive: true });
  janela.addEventListener("touchend", function () { tocando = false; }, { passive: true });
  janela.addEventListener("touchcancel", function () { tocando = false; }, { passive: true });

  let listaAtual = [];
  function aoMudarTamanho() {
    if (listaAtual.length) montarCarrossel(listaAtual);
  }
  let esperaResize = null;
  window.addEventListener("resize", function () {
    clearTimeout(esperaResize);
    esperaResize = setTimeout(aoMudarTamanho, 200);
  });

  function adicionarCopia(dep) {
    const copia = criarCard(dep);
    copia.classList.add("depoimento-copia");
    copia.setAttribute("aria-hidden", "true");
    trilho.appendChild(copia);
  }

  function montarCarrossel(lista) {
    listaAtual = lista;
    trilho.innerHTML = "";
    larguraDaVolta = 0;

    if (lista.length === 0) {
      const aviso = document.createElement("p");
      aviso.className = "depoimentos-vazio";
      aviso.textContent = "Ainda não há depoimentos. Use o Spoty e seja o primeiro a contar como foi.";
      trilho.appendChild(aviso);
      janela.classList.remove("com-giro");
      return;
    }

    // 1ª volta: os depoimentos de verdade, repetidos até passar da largura da tela
    lista.forEach(function (dep) { trilho.appendChild(criarCard(dep)); });
    let repeticoes = 0;
    while (trilho.scrollWidth < janela.clientWidth + 400 && repeticoes < 20) {
      lista.forEach(adicionarCopia);
      repeticoes++;
    }
    const cartoesDaVolta = trilho.children.length;

    // 2ª volta: cópia da 1ª, para o recomeço não aparecer
    const primeiraVolta = Array.prototype.slice.call(trilho.children);
    primeiraVolta.forEach(function (cartao) {
      const copia = cartao.cloneNode(true);
      copia.classList.add("depoimento-copia");
      copia.setAttribute("aria-hidden", "true");
      trilho.appendChild(copia);
    });

    larguraDaVolta = trilho.children[cartoesDaVolta].offsetLeft - trilho.children[0].offsetLeft;
    janela.classList.add("com-giro");
    janela.scrollLeft = 0;
    posicao = 0;

    if (quadro === null) {
      ultimoQuadro = null;
      quadro = requestAnimationFrame(girar);
    }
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
  // ---------- Formulário "Escrever depoimento" ----------
  // Cada pessoa pode publicar quantos depoimentos quiser (até 5 por dia).
  // Para editar ou excluir, ela usa "Meus depoimentos", em Meu perfil.
  // O banco confere cada texto e recusa palavras ofensivas e links.
  const botaoAbrir = document.getElementById("feedbackAbrir");
  const linkMeus = document.getElementById("feedbackMeus");
  const form = document.getElementById("feedbackForm");
  const campoCidade = document.getElementById("feedbackCidade");
  const campoMensagem = document.getElementById("feedbackMensagem");
  const contador = document.getElementById("feedbackContador");
  const botaoCancelar = document.getElementById("feedbackCancelar");
  const botoesNota = document.querySelectorAll(".feedback-nota button");
  let notaEscolhida = 0;
  let usuarioAtual = null;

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

  function limparFormulario() {
    form.reset();
    marcarNota(0);
    atualizarContador();
  }

  async function atualizarEstadoDoUsuario() {
    const { data: { session } } = await supabaseClient.auth.getSession();
    usuarioAtual = session ? session.user : null;

    if (!usuarioAtual) {
      form.hidden = true;
      limparFormulario();
      botaoAbrir.textContent = "Entre para escrever um depoimento";
      if (linkMeus) linkMeus.hidden = true;
      return;
    }

    botaoAbrir.textContent = "Escrever depoimento";
    if (linkMeus) linkMeus.hidden = false;
  }

  if (botaoAbrir && form) {
    botaoAbrir.addEventListener("click", function () {
      if (!usuarioAtual) {
        window.location.href = PAGINA_LOGIN;
        return;
      }
      form.hidden = !form.hidden;
      if (!form.hidden) campoMensagem.focus();
    });

    botoesNota.forEach(function (botao) {
      botao.addEventListener("click", function () {
        marcarNota(Number(botao.dataset.nota));
      });
    });

    campoMensagem.addEventListener("input", atualizarContador);

    botaoCancelar.addEventListener("click", function () {
      limparFormulario();
      form.hidden = true;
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
        mostrarToast("Escolha uma nota de 1 a 5 estrelas.");
        return;
      }
      if (mensagem.length < 10) {
        mostrarToast("Escreva pelo menos 10 caracteres.");
        campoMensagem.focus();
        return;
      }

      const botaoPublicar = form.querySelector("button[type='submit']");
      if (botaoPublicar) botaoPublicar.disabled = true;

      const { error } = await supabaseClient
        .from("feedbacks")
        .insert({
          user_id: usuarioAtual.id,
          nota: notaEscolhida,
          mensagem: mensagem,
          cidade: cidade === "" ? null : cidade
        });

      if (botaoPublicar) botaoPublicar.disabled = false;

      if (error) {
        console.error("Erro ao publicar depoimento:", error);
        mostrarToast(mensagemDeErroDoDepoimento(error));
        if (/CONTEUDO_BLOQUEADO|LINK_BLOQUEADO/.test(error.message || "")) campoMensagem.focus();
        return;
      }

      limparFormulario();
      form.hidden = true;
      mostrarToast("Depoimento publicado. Obrigado!");
      await carregarDepoimentos();
    });

    supabaseClient.auth.onAuthStateChange(function () {
      setTimeout(atualizarEstadoDoUsuario, 0);
    });
    atualizarEstadoDoUsuario();
  }

  carregarDepoimentos();
})();
