// ==========================================
// SPOTY - CARROSSEL DE DEPOIMENTOS
// ==========================================
// - Busca os depoimentos na tabela "feedbacks" do Supabase.
// - Mostra num carrossel que gira sozinho e para com o mouse em cima
//   (também dá para rolar com o dedo ou pelas setas).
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
  // Os cartões andam devagar para o lado, sem parar, e voltam ao começo
  // sem "pulo" (a lista é repetida no fim do trilho).
  // Ele para quando:
  //   - o mouse está em cima dos depoimentos;
  //   - algum cartão ou seta está com o foco do teclado;
  //   - a pessoa toca, arrasta ou usa as setas (volta a girar logo depois);
  //   - a pessoa aperta o botão de pausa;
  //   - a aba do navegador está escondida;
  //   - o sistema pede menos movimento (aí ele nem começa a girar).

  const janela = carrossel.querySelector(".depoimentos-janela");
  const setaAnterior = document.getElementById("carrosselAnterior");
  const setaProximo = document.getElementById("carrosselProximo");
  const botaoPausa = document.getElementById("carrosselPausa");

  const VELOCIDADE = 35;          // pixels por segundo
  const ESPERA_APOS_TOQUE = 3000; // ms parado depois que a pessoa mexe
  const menosMovimento = window.matchMedia("(prefers-reduced-motion: reduce)");

  let larguraDaVolta = 0;   // distância até o começo da cópia
  let posicao = 0;          // posição atual (com casas decimais)
  let ultimoQuadro = null;
  let quadro = null;
  let mouseEmCima = false;
  let comFoco = false;
  let pausadoPeloBotao = false;
  let esperandoAte = 0;

  function podeGirar() {
    return larguraDaVolta > 0 &&
      !menosMovimento.matches &&
      !pausadoPeloBotao &&
      !mouseEmCima &&
      !comFoco &&
      !document.hidden &&
      Date.now() >= esperandoAte;
  }

  // Mantém a posição dentro da primeira volta (a cópia é idêntica)
  function ajustarVolta(valor) {
    if (larguraDaVolta <= 0) return valor;
    while (valor >= larguraDaVolta) valor -= larguraDaVolta;
    while (valor < 0) valor += larguraDaVolta;
    return valor;
  }

  function girar(agora) {
    quadro = requestAnimationFrame(girar);
    const passou = ultimoQuadro === null ? 0 : Math.min(agora - ultimoQuadro, 100);
    ultimoQuadro = agora;

    const girando = podeGirar();
    janela.classList.toggle("girando", girando);
    if (!girando) {
      posicao = janela.scrollLeft;
      return;
    }

    // Se algo mais moveu a faixa (ex.: rolagem da pessoa), segue de onde ela está
    if (Math.abs(janela.scrollLeft - posicao) > 2) posicao = janela.scrollLeft;
    posicao = ajustarVolta(posicao + (VELOCIDADE * passou) / 1000);
    janela.scrollLeft = posicao;
  }

  function iniciarGiro() {
    if (quadro === null) {
      ultimoQuadro = null;
      posicao = janela.scrollLeft;
      quadro = requestAnimationFrame(girar);
    }
  }

  function pararGiro() {
    if (quadro !== null) cancelAnimationFrame(quadro);
    quadro = null;
    janela.classList.remove("girando");
  }

  // A pessoa mexeu: espera um pouco antes de voltar a girar
  function esperarAposToque() {
    esperandoAte = Date.now() + ESPERA_APOS_TOQUE;
  }

  function atualizarBotaoPausa() {
    if (!botaoPausa) return;
    const semGiro = larguraDaVolta <= 0 || menosMovimento.matches;
    botaoPausa.hidden = semGiro;
    botaoPausa.setAttribute("aria-pressed", pausadoPeloBotao ? "true" : "false");
    botaoPausa.setAttribute("aria-label", pausadoPeloBotao ? "Voltar a girar os depoimentos" : "Pausar os depoimentos");
    botaoPausa.textContent = pausadoPeloBotao ? "▶" : "❚❚";
  }

  // As setas só aparecem quando há mais depoimentos do que cabem na tela.
  // Com o giro, a lista não tem fim: as setas nunca ficam desativadas.
  function atualizarSetas() {
    const sobra = janela.scrollWidth - janela.clientWidth;
    const temMais = sobra > 4;
    setaAnterior.hidden = !temMais;
    setaProximo.hidden = !temMais;
    if (larguraDaVolta > 0) {
      setaAnterior.disabled = false;
      setaProximo.disabled = false;
    } else {
      setaAnterior.disabled = janela.scrollLeft <= 4;
      setaProximo.disabled = janela.scrollLeft >= sobra - 4;
    }
  }

  function rolar(direcao) {
    esperarAposToque();
    const cartao = trilho.querySelector(".depoimento");
    const passo = cartao ? cartao.getBoundingClientRect().width + 16 : janela.clientWidth * 0.8;
    // Perto da ponta, salta para a cópia equivalente antes de rolar
    if (larguraDaVolta > 0) {
      if (direcao < 0 && janela.scrollLeft < passo) janela.scrollLeft += larguraDaVolta;
      if (direcao > 0 && janela.scrollLeft + passo >= larguraDaVolta * 2 - janela.clientWidth) janela.scrollLeft -= larguraDaVolta;
    }
    janela.scrollBy({ left: direcao * passo, behavior: "smooth" });
  }

  setaProximo.addEventListener("click", function () { rolar(1); });
  setaAnterior.addEventListener("click", function () { rolar(-1); });
  if (botaoPausa) {
    botaoPausa.addEventListener("click", function () {
      pausadoPeloBotao = !pausadoPeloBotao;
      atualizarBotaoPausa();
    });
  }

  // Mouse em cima: para. Saiu: volta a girar.
  carrossel.addEventListener("mouseenter", function () { mouseEmCima = true; });
  carrossel.addEventListener("mouseleave", function () { mouseEmCima = false; });

  // Teclado: enquanto o foco estiver nos depoimentos, fica parado
  carrossel.addEventListener("focusin", function () { comFoco = true; });
  carrossel.addEventListener("focusout", function (e) {
    if (!carrossel.contains(e.relatedTarget)) comFoco = false;
  });

  // Toque, arrasto e rodinha do mouse: a pessoa assume e o giro espera
  ["touchstart", "pointerdown", "wheel"].forEach(function (evento) {
    janela.addEventListener(evento, esperarAposToque, { passive: true });
  });
  janela.addEventListener("scroll", function () {
    // Quem moveu foi a pessoa (e não o giro): mantém a posição dentro da volta
    if (!janela.classList.contains("girando") && larguraDaVolta > 0 && Date.now() < esperandoAte) {
      const ajustada = ajustarVolta(janela.scrollLeft);
      if (Math.abs(ajustada - janela.scrollLeft) > 1 && janela.scrollLeft >= larguraDaVolta * 1.5) {
        janela.scrollLeft = ajustada;
      }
    }
    atualizarSetas();
  }, { passive: true });

  window.addEventListener("resize", function () {
    medirVolta();
    atualizarSetas();
  });
  menosMovimento.addEventListener("change", atualizarBotaoPausa);

  // Mede o tamanho de uma volta completa (do 1º cartão até a 1ª cópia)
  function medirVolta() {
    const primeiraCopia = trilho.querySelector(".depoimento-copia");
    larguraDaVolta = primeiraCopia ? primeiraCopia.offsetLeft - trilho.firstElementChild.offsetLeft : 0;
  }

  function montarCarrossel(lista) {
    pararGiro();
    trilho.innerHTML = "";
    larguraDaVolta = 0;

    if (lista.length === 0) {
      const aviso = document.createElement("p");
      aviso.className = "depoimentos-vazio";
      aviso.textContent = "Ainda não há depoimentos. Use o Spoty e seja o primeiro a contar como foi.";
      trilho.appendChild(aviso);
    } else {
      lista.forEach(function (dep) { trilho.appendChild(criarCard(dep)); });

      // Só gira quando os depoimentos não cabem todos na tela.
      // A cópia fica escondida dos leitores de tela e do teclado.
      if (trilho.scrollWidth > janela.clientWidth + 4) {
        lista.forEach(function (dep) {
          const copia = criarCard(dep);
          copia.classList.add("depoimento-copia");
          copia.setAttribute("aria-hidden", "true");
          copia.inert = true;
          trilho.appendChild(copia);
        });
        medirVolta();
      }
    }

    janela.classList.toggle("com-giro", larguraDaVolta > 0);
    janela.scrollLeft = 0;
    posicao = 0;
    atualizarSetas();
    atualizarBotaoPausa();
    if (larguraDaVolta > 0) iniciarGiro();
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
