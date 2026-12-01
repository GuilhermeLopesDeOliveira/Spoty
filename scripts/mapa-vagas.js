// ==========================================
// SPOTY - VAGAS NO MAPA
// ==========================================
// Busca na tabela "estacionamentos" os estacionamentos que estão dentro
// da área visível do mapa e coloca um pino para cada um.
// O pino mostra quantas vagas livres o dono informou, com cor:
//   verde   = bastante vaga | amarelo = poucas | vermelho = lotado
//
// Sempre que o mapa é arrastado ou o zoom muda, a lista é atualizada.
// Depende de: Leaflet, supabaseClient.js e script.js (variável mapaSpoty).

(function () {
  const contador = document.getElementById("contadorVagas");

  // Abaixo deste zoom a área fica grande demais para buscar
  const ZOOM_MINIMO_PARA_BUSCAR = 11;

  // Limite de pinos por busca (protege o banco e o navegador)
  const LIMITE_DE_PINOS = 200;

  let camadaVagas = null;
  let esperaMovimento = null;
  let buscaAtual = 0;

  if (typeof mapaSpoty === "undefined" || !mapaSpoty || typeof L === "undefined") {
    return;
  }

  camadaVagas = L.layerGroup().addTo(mapaSpoty);

  // ---------- Funções de apoio ----------

  function atualizarContador(texto) {
    if (contador) {
      contador.textContent = texto;
    }
  }

  function corDoPino(livres, total) {
    if (livres <= 0) return "lotado";
    if (livres / total <= 0.2) return "poucas";
    return "livre";
  }

  // "há 5 min", "há 2 h", "há 3 dias"
  function tempoDesde(dataTexto) {
    const minutos = Math.floor((Date.now() - new Date(dataTexto).getTime()) / 60000);
    if (minutos < 1) return "agora mesmo";
    if (minutos < 60) return "há " + minutos + " min";
    const horas = Math.floor(minutos / 60);
    if (horas < 24) return "há " + horas + " h";
    const dias = Math.floor(horas / 24);
    return "há " + dias + (dias === 1 ? " dia" : " dias");
  }

  function formatarPreco(valor) {
    if (valor === null || valor === undefined) {
      return "Preço não informado";
    }
    if (Number(valor) === 0) {
      return "Gratuito";
    }
    return Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) + "/hora";
  }

  // Cria um elemento com texto (textContent evita injeção de HTML)
  function criar(tag, classe, texto) {
    const el = document.createElement(tag);
    if (classe) el.className = classe;
    if (texto !== undefined) el.textContent = texto;
    return el;
  }

  // Conteúdo do balão que abre ao clicar no pino
  function montarPopup(est) {
    const caixa = criar("div", "popup-vaga");

    caixa.appendChild(criar("strong", "popup-vaga-nome", est.nome));
    caixa.appendChild(criar("span", "popup-vaga-endereco", est.endereco));

    const vagas = criar(
      "p",
      "popup-vaga-livres popup-" + corDoPino(est.vagas_livres, est.total_vagas),
      est.vagas_livres <= 0
        ? "Lotado no momento"
        : est.vagas_livres + " de " + est.total_vagas + " vagas livres"
    );
    caixa.appendChild(vagas);

    caixa.appendChild(criar("span", "popup-vaga-info", formatarPreco(est.preco_hora)));

    if (est.horario) {
      caixa.appendChild(criar("span", "popup-vaga-info", est.horario));
    }

    caixa.appendChild(
      criar("small", "popup-vaga-atualizado", "Informado pelo estacionamento " + tempoDesde(est.atualizado_em))
    );

    const rota = criar("a", "popup-vaga-rota", "Como chegar");
    rota.href = "https://www.google.com/maps/dir/?api=1&destination=" + est.lat + "," + est.lng;
    rota.target = "_blank";
    rota.rel = "noopener";
    caixa.appendChild(rota);

    return caixa;
  }

  function criarPino(est) {
    const cor = corDoPino(est.vagas_livres, est.total_vagas);
    const numero = est.vagas_livres > 99 ? "99+" : String(est.vagas_livres);

    const icone = L.divIcon({
      className: "pino-vaga pino-" + cor,
      html: "<span><b>" + numero + "</b></span>",
      iconSize: [36, 36],
      iconAnchor: [18, 36],
      popupAnchor: [0, -34]
    });

    return L.marker([est.lat, est.lng], {
      icon: icone,
      title: est.nome,
      alt: est.nome + ": " + est.vagas_livres + " vagas livres"
    }).bindPopup(montarPopup(est));
  }

  // ---------- Busca no banco ----------

  async function carregarVagasDaArea() {
    if (mapaSpoty.getZoom() < ZOOM_MINIMO_PARA_BUSCAR) {
      camadaVagas.clearLayers();
      atualizarContador("Aproxime o mapa para ver as vagas");
      return;
    }

    // Se o usuário mexer no mapa várias vezes seguidas, só a última busca vale
    const minhaBusca = ++buscaAtual;
    const area = mapaSpoty.getBounds();

    atualizarContador("Procurando vagas...");

    const { data, error } = await supabaseClient
      .from("estacionamentos")
      .select("id, nome, endereco, lat, lng, total_vagas, vagas_livres, preco_hora, horario, atualizado_em")
      .eq("ativo", true)
      .gte("lat", area.getSouth())
      .lte("lat", area.getNorth())
      .gte("lng", area.getWest())
      .lte("lng", area.getEast())
      .order("vagas_livres", { ascending: false })
      .limit(LIMITE_DE_PINOS);

    if (minhaBusca !== buscaAtual) {
      return;
    }

    if (error) {
      console.error("Erro ao carregar vagas:", error);
      atualizarContador("Não foi possível carregar as vagas");
      return;
    }

    camadaVagas.clearLayers();
    data.forEach(function (est) {
      criarPino(est).addTo(camadaVagas);
    });

    if (data.length === 0) {
      atualizarContador("Nenhum estacionamento nesta área ainda");
    } else {
      const comVaga = data.filter(function (est) { return est.vagas_livres > 0; }).length;
      atualizarContador(
        data.length + (data.length === 1 ? " estacionamento" : " estacionamentos") +
        " · " + comVaga + " com vaga"
      );
    }
  }

  // Espera o mapa parar de se mexer antes de buscar (evita uma busca por pixel)
  mapaSpoty.on("moveend", function () {
    clearTimeout(esperaMovimento);
    esperaMovimento = setTimeout(carregarVagasDaArea, 350);
  });

  // ---------- Abrir o mapa num ponto vindo do link ----------
  // Ex.: index.html?lat=-23.55&lng=-46.63 (usado pelo painel do dono, "Ver no mapa")
  const parametros = new URLSearchParams(window.location.search);
  const latLink = parseFloat(parametros.get("lat"));
  const lngLink = parseFloat(parametros.get("lng"));

  if (!isNaN(latLink) && !isNaN(lngLink)) {
    mapaSpoty.setView([latLink, lngLink], ZOOM_PRECISO);
    document.getElementById("vagas")?.scrollIntoView({ block: "center" });
  }

  carregarVagasDaArea();
})();
