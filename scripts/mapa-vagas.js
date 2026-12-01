// ==========================================
// SPOTY - VAGAS NO MAPA E BUSCA POR DESTINO
// ==========================================
// Dois modos:
//
// 1) SEM DESTINO (ao abrir a página): mostra os estacionamentos
//    cadastrados no Spoty que estão na área visível do mapa.
//
// 2) COM DESTINO: a pessoa escolhe para onde vai (busca de endereço,
//    toque no mapa ou "Usar minha localização") e a distância máxima.
//    O Spoty junta três fontes e mostra tudo dentro do raio:
//      - Estacionamentos cadastrados pelos donos (tabela "estacionamentos")
//      - Zona Azul e vagas gratuitas conferidas pela equipe ("locais_publicos")
//      - Estacionamentos e vagas de rua do OpenStreetMap (Overpass API)
//    Cada opção é classificada em: particular, zona_azul ou gratuita.
//
// Depende de: Leaflet, supabaseClient.js e script.js (mapaSpoty).

(function () {
  if (typeof mapaSpoty === "undefined" || !mapaSpoty || typeof L === "undefined") {
    return;
  }

  // ---------- Configurações ----------

  const ZOOM_MINIMO_PARA_BUSCAR = 11;
  const LIMITE_DE_PINOS = 200;
  const RAIO_PADRAO = 500; // metros
  const RAIO_MINIMO = 50;
  const RAIO_MAXIMO = 3000;
  const CATEGORIAS = {
    particular: { nome: "Particular", letra: "P" },
    zona_azul: { nome: "Zona Azul", letra: "Z" },
    gratuita: { nome: "Gratuita", letra: "G" }
  };
  // Servidores públicos do OpenStreetMap (se o primeiro falhar, tenta o próximo)
  // Os dois primeiros são consultados AO MESMO TEMPO (vale o que responder
  // primeiro); o terceiro só é usado se os dois falharem.
  const SERVIDORES_OVERPASS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter"
  ];
  const TEMPO_LIMITE_OSM = 30000; // 30 s
  // Vagas na rua são muitas; acima deste raio a consulta fica pesada demais
  const RAIO_MAXIMO_RUA = 2000;

  // ---------- Elementos da página ----------

  const contador = document.getElementById("contadorVagas");
  const tituloMapa = document.getElementById("tituloMapa");
  const destinoBarra = document.getElementById("destinoBarra");
  const destinoNome = document.getElementById("destinoNome");
  const mapaDica = document.getElementById("mapaDica");
  const secaoResultados = document.getElementById("resultados");
  const listaResultados = document.getElementById("resultadosLista");
  const tituloResultados = document.getElementById("resultadosTitulo");
  const botoesRaio = document.querySelectorAll(".raio-escolha button");
  const botoesFiltro = document.querySelectorAll(".filtros-categoria .filtro");

  // ---------- Estado ----------

  const camadaVagas = L.layerGroup().addTo(mapaSpoty);
  let destino = null;          // { lat, lng, nome }
  let raio = RAIO_PADRAO;
  let filtro = "todas";
  let resultados = [];         // opções encontradas para o destino atual
  let pinoDestino = null;
  let circuloRaio = null;
  let esperaMovimento = null;
  let buscaAtual = 0;
  let ultimosAvisos = [];
  let controleOsm = null;      // permite cancelar a consulta anterior
  let esperaDestino = null;
  const pinosPorId = {};
  const cacheOsm = {};

  // ==========================================
  // FUNÇÕES DE APOIO
  // ==========================================

  function atualizarContador(texto) {
    if (contador) contador.textContent = texto;
  }

  function criar(tag, classe, texto) {
    const el = document.createElement(tag);
    if (classe) el.className = classe;
    if (texto !== undefined && texto !== null) el.textContent = texto;
    return el;
  }

  // Distância em metros entre dois pontos (fórmula de Haversine)
  function distanciaEmMetros(lat1, lng1, lat2, lng2) {
    const R = 6371000;
    const rad = Math.PI / 180;
    const dLat = (lat2 - lat1) * rad;
    const dLng = (lng2 - lng1) * rad;
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
  }

  function formatarDistancia(metros) {
    if (metros < 1000) return Math.max(10, Math.round(metros / 10) * 10) + " m";
    return (metros / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " km";
  }

  function formatarRaio(metros) {
    return metros < 1000 ? metros + " m" : (metros / 1000).toLocaleString("pt-BR") + " km";
  }

  function formatarPreco(valor) {
    if (valor === null || valor === undefined) return null;
    if (Number(valor) === 0) return "Gratuito";
    return Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) + "/hora";
  }

  function tempoDesde(dataTexto) {
    const minutos = Math.floor((Date.now() - new Date(dataTexto).getTime()) / 60000);
    if (minutos < 1) return "agora mesmo";
    if (minutos < 60) return "há " + minutos + " min";
    const horas = Math.floor(minutos / 60);
    if (horas < 24) return "há " + horas + " h";
    const dias = Math.floor(horas / 24);
    return "há " + dias + (dias === 1 ? " dia" : " dias");
  }

  // Retângulo que contém o círculo do raio (para filtrar no banco)
  function caixaDoRaio(lat, lng, metros) {
    const dLat = metros / 111320;
    const dLng = metros / (111320 * Math.cos(lat * Math.PI / 180));
    return { sul: lat - dLat, norte: lat + dLat, oeste: lng - dLng, leste: lng + dLng };
  }

  // ==========================================
  // FONTES DE DADOS
  // ==========================================

  // 1) Estacionamentos cadastrados no Spoty (com vagas livres informadas)
  async function buscarEstacionamentosSpoty(caixa) {
    const { data, error } = await supabaseClient
      .from("estacionamentos")
      .select("id, nome, endereco, lat, lng, total_vagas, vagas_livres, preco_hora, horario, atualizado_em")
      .eq("ativo", true)
      .gte("lat", caixa.sul).lte("lat", caixa.norte)
      .gte("lng", caixa.oeste).lte("lng", caixa.leste)
      .limit(LIMITE_DE_PINOS);

    if (error) throw error;

    return data.map(function (est) {
      return {
        id: "spoty-" + est.id,
        categoria: "particular",
        fonte: "Spoty",
        nome: est.nome,
        endereco: est.endereco,
        lat: est.lat,
        lng: est.lng,
        preco: formatarPreco(est.preco_hora),
        horario: est.horario,
        vagasLivres: est.vagas_livres,
        totalVagas: est.total_vagas,
        atualizadoEm: est.atualizado_em
      };
    });
  }

  // 2) Zona Azul e vagas gratuitas conferidas pela equipe
  async function buscarLocaisPublicos(caixa) {
    const { data, error } = await supabaseClient
      .from("locais_publicos")
      .select("id, categoria, nome, endereco, lat, lng, total_vagas, preco_texto, regras, conferido_em")
      .gte("lat", caixa.sul).lte("lat", caixa.norte)
      .gte("lng", caixa.oeste).lte("lng", caixa.leste)
      .limit(LIMITE_DE_PINOS);

    // Se a tabela ainda não existir, segue sem ela
    if (error) {
      console.warn("locais_publicos indisponível:", error.message);
      return [];
    }

    return data.map(function (local) {
      return {
        id: "local-" + local.id,
        categoria: local.categoria,
        fonte: "Conferido pelo Spoty",
        nome: local.nome,
        endereco: local.endereco,
        lat: local.lat,
        lng: local.lng,
        preco: local.categoria === "gratuita" ? "Gratuito" : local.preco_texto,
        horario: local.regras,
        totalVagas: local.total_vagas,
        conferidoEm: local.conferido_em
      };
    });
  }

  // 3) OpenStreetMap: estacionamentos e vagas na rua ao redor do destino
  function montarConsultaOverpass(lat, lng, metros) {
    const centro = lat.toFixed(6) + "," + lng.toFixed(6);
    const perto = "(around:" + metros + "," + centro + ")";
    const pertoRua = "(around:" + Math.min(metros, RAIO_MAXIMO_RUA) + "," + centro + ")";
    // Chaves escritas uma a uma (sem expressão regular): a consulta fica bem mais rápida
    const ruas = ["parking:both", "parking:left", "parking:right",
      "parking:lane:both", "parking:lane:left", "parking:lane:right"]
      .map(function (chave) { return 'way["' + chave + '"]' + pertoRua + ";"; })
      .join("");
    return "[out:json][timeout:25];(" +
      'nwr["amenity"="parking"]' + perto + ";" +
      ruas +
      ");out tags center 400;";
  }

  // Lê as etiquetas de vaga na rua: "parking:both:fee", "parking:condition:right" etc.
  function etiquetasDeRua(tags) {
    const valores = [];
    Object.keys(tags).forEach(function (chave) {
      if (/^parking:(lane:|condition:)?(both|left|right)(:|$)/.test(chave)) {
        valores.push(chave + "=" + tags[chave]);
      }
    });
    return valores.join(";");
  }

  // Decide a categoria de um elemento do OpenStreetMap (ou null para ignorar)
  function classificarOsm(tags) {
    const texto = ((tags.name || "") + " " + (tags.operator || "") + " " + (tags.zone || "")).toLowerCase();
    const pareceZonaAzul = /zona azul|rotativ/.test(texto);

    // Vaga na rua (rua com etiquetas parking:*)
    if (tags.highway) {
      const rua = etiquetasDeRua(tags);
      if (/=(no_parking|no_stopping|no|separate)(;|$)/.test(rua) && !/fee=|condition/.test(rua)) return null;
      if (/:fee=yes|condition[^=]*=ticket|condition[^=]*=disc|=ticket/.test(rua) || pareceZonaAzul) return "zona_azul";
      if (/:fee=no|condition[^=]*=free|=free/.test(rua)) return "gratuita";
      return null; // vaga na rua sem informação de cobrança: não dá para afirmar nada
    }

    // Estacionamento (amenity=parking)
    if (tags.access === "private" || tags.access === "no") return null;
    if (pareceZonaAzul || tags.parking === "street_side" && tags.fee === "yes") return "zona_azul";
    if (tags.fee === "no") return "gratuita";
    return "particular";
  }

  function converterOsm(elemento) {
    const tags = elemento.tags || {};
    const categoria = classificarOsm(tags);
    if (!categoria) return null;

    const lat = elemento.lat !== undefined ? elemento.lat : elemento.center && elemento.center.lat;
    const lng = elemento.lon !== undefined ? elemento.lon : elemento.center && elemento.center.lon;
    if (lat === undefined || lng === undefined) return null;

    const ehRua = !!tags.highway;
    let nome = tags.name || null;
    if (ehRua) {
      nome = "Vagas na rua" + (tags.name ? " — " + tags.name : "");
    } else if (!nome) {
      nome = categoria === "gratuita" ? "Estacionamento gratuito" : "Estacionamento";
    }

    let preco = null;
    if (categoria === "gratuita") preco = "Gratuito";
    else if (tags.charge) preco = tags.charge;
    else if (categoria === "particular" && tags.fee === "yes") preco = "Pago (valor não informado)";
    else if (categoria === "particular") preco = "Cobrança não informada";
    else if (categoria === "zona_azul") preco = "Rotativo pago — confira a placa";

    const enderecoPartes = [tags["addr:street"], tags["addr:housenumber"]].filter(Boolean);

    return {
      id: "osm-" + elemento.type + "-" + elemento.id,
      categoria: categoria,
      fonte: "OpenStreetMap",
      nome: nome,
      endereco: enderecoPartes.length ? enderecoPartes.join(", ") : null,
      lat: lat,
      lng: lng,
      preco: preco,
      horario: tags.opening_hours || tags["parking:condition:time_interval"] || null,
      totalVagas: tags.capacity ? parseInt(tags.capacity, 10) || null : null,
      soClientes: tags.access === "customers"
    };
  }

  async function consultarServidor(servidor, consulta, sinal) {
    const resposta = await fetch(servidor, {
      method: "POST",
      body: "data=" + encodeURIComponent(consulta),
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal: sinal
    });
    if (!resposta.ok) throw new Error(servidor + " respondeu " + resposta.status);
    return resposta.json();
  }

  async function buscarOpenStreetMap(lat, lng, metros) {
    const chave = lat.toFixed(4) + "," + lng.toFixed(4) + "," + metros;
    if (cacheOsm[chave]) return cacheOsm[chave];

    // Cancela a consulta anterior: o servidor público só aceita 2 consultas
    // ao mesmo tempo por pessoa, e mudar o destino várias vezes seguidas
    // fazia todas falharem.
    if (controleOsm) controleOsm.abort();
    const controle = new AbortController();
    controleOsm = controle;
    const tempoLimite = setTimeout(function () { controle.abort(); }, TEMPO_LIMITE_OSM);

    const consulta = montarConsultaOverpass(lat, lng, metros);
    let json;

    try {
      try {
        json = await Promise.any([
          consultarServidor(SERVIDORES_OVERPASS[0], consulta, controle.signal),
          consultarServidor(SERVIDORES_OVERPASS[1], consulta, controle.signal)
        ]);
      } catch (erroDosDois) {
        if (controle.signal.aborted) throw erroDosDois;
        console.warn("[Spoty] OpenStreetMap: tentando servidor reserva", erroDosDois);
        json = await consultarServidor(SERVIDORES_OVERPASS[2], consulta, controle.signal);
      }
    } finally {
      clearTimeout(tempoLimite);
    }

    const lista = (json.elements || []).map(converterOsm).filter(Boolean);
    console.info("[Spoty] OpenStreetMap: " + (json.elements || []).length + " elementos, " + lista.length + " opções úteis");
    cacheOsm[chave] = lista;
    return lista;
  }

  // ==========================================
  // PINOS E BALÕES
  // ==========================================

  function textoDeVagas(op) {
    if (op.vagasLivres !== undefined && op.vagasLivres !== null) {
      return op.vagasLivres <= 0 ? "Lotado no momento" : op.vagasLivres + " de " + op.totalVagas + " vagas livres";
    }
    if (op.totalVagas) return op.totalVagas + " vagas (sem informação de ocupação)";
    return null;
  }

  function montarPopup(op) {
    const caixa = criar("div", "popup-vaga");

    const selo = criar("span", "selo-categoria selo-" + op.categoria, CATEGORIAS[op.categoria].nome);
    caixa.appendChild(selo);
    caixa.appendChild(criar("strong", "popup-vaga-nome", op.nome));
    if (op.endereco) caixa.appendChild(criar("span", "popup-vaga-endereco", op.endereco));
    if (op.distancia !== undefined) {
      caixa.appendChild(criar("span", "popup-vaga-distancia", formatarDistancia(op.distancia) + " do destino"));
    }

    const vagas = textoDeVagas(op);
    if (vagas) {
      const classe = op.vagasLivres === undefined || op.vagasLivres === null
        ? "popup-vaga-info"
        : "popup-vaga-livres " + (op.vagasLivres <= 0 ? "popup-lotado" : op.vagasLivres / op.totalVagas <= 0.2 ? "popup-poucas" : "popup-livre");
      caixa.appendChild(criar("p", classe, vagas));
    }
    if (op.preco) caixa.appendChild(criar("span", "popup-vaga-info", op.preco));
    if (op.horario) caixa.appendChild(criar("span", "popup-vaga-info", op.horario));
    if (op.soClientes) caixa.appendChild(criar("span", "popup-vaga-info", "Só para clientes do local"));

    let origem = "Fonte: " + op.fonte;
    if (op.atualizadoEm) origem = "Informado pelo estacionamento " + tempoDesde(op.atualizadoEm);
    if (op.conferidoEm) origem = "Conferido pelo Spoty em " + new Date(op.conferidoEm + "T12:00:00").toLocaleDateString("pt-BR");
    caixa.appendChild(criar("small", "popup-vaga-atualizado", origem));

    const rota = criar("a", "popup-vaga-rota", "Como chegar");
    rota.href = "https://www.google.com/maps/dir/?api=1&destination=" + op.lat + "," + op.lng;
    rota.target = "_blank";
    rota.rel = "noopener";
    caixa.appendChild(rota);

    return caixa;
  }

  function criarPino(op) {
    let texto = CATEGORIAS[op.categoria].letra;
    let extra = "";
    if (op.vagasLivres !== undefined && op.vagasLivres !== null) {
      texto = op.vagasLivres > 99 ? "99+" : String(op.vagasLivres);
      if (op.vagasLivres <= 0) extra = " pino-esgotado";
    }

    const icone = L.divIcon({
      className: "pino-vaga pino-" + op.categoria + extra,
      html: "<span><b>" + texto + "</b></span>",
      iconSize: [36, 36],
      iconAnchor: [18, 36],
      popupAnchor: [0, -34]
    });

    const pino = L.marker([op.lat, op.lng], {
      icon: icone,
      title: op.nome,
      alt: CATEGORIAS[op.categoria].nome + ": " + op.nome
    }).bindPopup(montarPopup(op));

    pinosPorId[op.id] = pino;
    return pino;
  }

  // ==========================================
  // MODO 1: SEM DESTINO (área visível do mapa)
  // ==========================================

  async function carregarVagasDaArea() {
    if (destino) return;

    if (mapaSpoty.getZoom() < ZOOM_MINIMO_PARA_BUSCAR) {
      camadaVagas.clearLayers();
      atualizarContador("Aproxime o mapa para ver as vagas");
      return;
    }

    const minhaBusca = ++buscaAtual;
    const area = mapaSpoty.getBounds();
    atualizarContador("Procurando vagas...");

    let lista;
    try {
      lista = await buscarEstacionamentosSpoty({
        sul: area.getSouth(), norte: area.getNorth(), oeste: area.getWest(), leste: area.getEast()
      });
    } catch (erro) {
      console.error("Erro ao carregar vagas:", erro);
      if (minhaBusca === buscaAtual) atualizarContador("Não foi possível carregar as vagas");
      return;
    }

    if (minhaBusca !== buscaAtual || destino) return;

    camadaVagas.clearLayers();
    lista.forEach(function (op) { criarPino(op).addTo(camadaVagas); });

    if (lista.length === 0) {
      atualizarContador("Escolha um destino para ver as vagas");
    } else {
      const comVaga = lista.filter(function (op) { return op.vagasLivres > 0; }).length;
      atualizarContador(
        lista.length + (lista.length === 1 ? " estacionamento" : " estacionamentos") + " · " + comVaga + " com vaga"
      );
    }
  }

  mapaSpoty.on("moveend", function () {
    if (destino) return;
    clearTimeout(esperaMovimento);
    esperaMovimento = setTimeout(carregarVagasDaArea, 350);
  });

  // ==========================================
  // MODO 2: COM DESTINO E RAIO
  // ==========================================

  function desenharDestinoERaio() {
    if (pinoDestino) pinoDestino.remove();
    if (circuloRaio) circuloRaio.remove();

    // Tira o pino antigo do script.js (busca/GPS), o destino tem o seu próprio
    if (typeof marcadorSpoty !== "undefined" && marcadorSpoty) {
      marcadorSpoty.remove();
      marcadorSpoty = null;
    }
    if (typeof circuloPrecisao !== "undefined" && circuloPrecisao) {
      circuloPrecisao.remove();
      circuloPrecisao = null;
    }

    circuloRaio = L.circle([destino.lat, destino.lng], {
      radius: raio,
      color: "#0B1E33",
      weight: 2,
      dashArray: "6 6",
      fillColor: "#0B1E33",
      fillOpacity: 0.07,
      interactive: false
    }).addTo(mapaSpoty);

    pinoDestino = L.marker([destino.lat, destino.lng], {
      icon: L.divIcon({
        className: "pino-destino",
        html: "<span></span>",
        iconSize: [26, 26],
        iconAnchor: [13, 13]
      }),
      title: "Destino: " + destino.nome,
      zIndexOffset: 1000
    }).addTo(mapaSpoty);

    mapaSpoty.fitBounds(circuloRaio.getBounds(), { padding: [16, 16] });
  }

  async function buscarPertoDoDestino() {
    const minhaBusca = ++buscaAtual;
    const caixa = caixaDoRaio(destino.lat, destino.lng, raio);

    camadaVagas.clearLayers();
    atualizarContador("Procurando opções...");
    mostrarCarregandoLista();

    const [spoty, locais, osm] = await Promise.allSettled([
      buscarEstacionamentosSpoty(caixa),
      buscarLocaisPublicos(caixa),
      buscarOpenStreetMap(destino.lat, destino.lng, raio)
    ]);

    if (minhaBusca !== buscaAtual) return;

    const avisos = [];
    if (spoty.status === "rejected") avisos.push("Os estacionamentos do Spoty não carregaram agora.");
    if (osm.status === "rejected") {
      console.warn("[Spoty] OpenStreetMap falhou:", osm.reason);
      avisos.push({
        texto: "O OpenStreetMap (fonte das vagas gratuitas, de Zona Azul e de vários estacionamentos) não respondeu agora.",
        tentarDeNovo: true
      });
    }

    const doSpoty = spoty.status === "fulfilled" ? spoty.value : [];
    const conferidos = locais.status === "fulfilled" ? locais.value : [];
    const doOsm = osm.status === "fulfilled" ? osm.value : [];

    // Junta tudo, calcula a distância e fica só com o que está dentro do raio
    const proprios = doSpoty.concat(conferidos);
    const todos = proprios.concat(
      // Ignora pontos do OpenStreetMap que já temos cadastrados (mesma categoria a menos de 40 m)
      doOsm.filter(function (o) {
        return !proprios.some(function (p) {
          return p.categoria === o.categoria && distanciaEmMetros(p.lat, p.lng, o.lat, o.lng) < 40;
        });
      })
    );

    resultados = todos
      .map(function (op) {
        op.distancia = distanciaEmMetros(destino.lat, destino.lng, op.lat, op.lng);
        return op;
      })
      .filter(function (op) { return op.distancia <= raio; })
      .sort(function (a, b) { return a.distancia - b.distancia; })
      .slice(0, LIMITE_DE_PINOS);

    resultados.forEach(function (op) { criarPino(op); });
    aplicarFiltro(avisos);
  }

  function aplicarFiltro(avisos) {
    if (avisos) ultimosAvisos = avisos;
    camadaVagas.clearLayers();

    const visiveis = resultados.filter(function (op) {
      return filtro === "todas" || op.categoria === filtro;
    });
    visiveis.forEach(function (op) { pinosPorId[op.id].addTo(camadaVagas); });

    // Contagem por categoria nos botões de filtro
    const contar = function (cat) {
      return resultados.filter(function (op) { return op.categoria === cat; }).length;
    };
    document.getElementById("contaTodas").textContent = resultados.length;
    document.getElementById("contaParticular").textContent = contar("particular");
    document.getElementById("contaZona_azul").textContent = contar("zona_azul");
    document.getElementById("contaGratuita").textContent = contar("gratuita");

    atualizarContador(
      resultados.length === 0
        ? "Nenhuma opção até " + formatarRaio(raio)
        : resultados.length + (resultados.length === 1 ? " opção" : " opções") + " até " + formatarRaio(raio)
    );

    tituloResultados.textContent = resultados.length === 0
      ? "Nenhuma opção até " + formatarRaio(raio) + " do destino"
      : resultados.length + (resultados.length === 1 ? " opção" : " opções") + " até " + formatarRaio(raio) + " do destino";

    montarLista(visiveis, ultimosAvisos);
  }

  // ==========================================
  // LISTA DE RESULTADOS
  // ==========================================

  function mostrarCarregandoLista() {
    secaoResultados.hidden = false;
    listaResultados.innerHTML = "";
    listaResultados.appendChild(criar("p", "resultados-vazio", "Procurando estacionamentos, Zona Azul e vagas gratuitas..."));
  }

  function montarLista(visiveis, avisos) {
    secaoResultados.hidden = false;
    listaResultados.innerHTML = "";

    avisos.forEach(function (aviso) {
      const caixa = criar("div", "resultados-aviso");
      caixa.appendChild(criar("span", "", typeof aviso === "string" ? aviso : aviso.texto));
      if (aviso.tentarDeNovo) {
        const botao = criar("button", "resultados-tentar", "Tentar de novo");
        botao.type = "button";
        botao.addEventListener("click", function () {
          if (destino) agendarBusca();
        });
        caixa.appendChild(botao);
      }
      listaResultados.appendChild(caixa);
    });

    if (visiveis.length === 0) {
      const vazio = criar("div", "resultados-vazio");
      vazio.appendChild(criar("strong", "", resultados.length === 0
        ? "Não encontramos opções dentro de " + formatarRaio(raio) + "."
        : "Nenhuma opção desta categoria dentro de " + formatarRaio(raio) + "."));
      vazio.appendChild(criar("span", "", raio < 5000
        ? "Tente aumentar a distância máxima."
        : "Os dados desta região ainda são poucos. Se você conhece um estacionamento aqui, ele pode se cadastrar no Spoty."));
      listaResultados.appendChild(vazio);
      return;
    }

    visiveis.forEach(function (op) {
      listaResultados.appendChild(montarCartao(op));
    });
  }

  function montarCartao(op) {
    const cartao = criar("article", "resultado resultado-" + op.categoria);

    const icone = criar("div", "resultado-icone", CATEGORIAS[op.categoria].letra);
    icone.setAttribute("aria-hidden", "true");

    const corpo = criar("div", "resultado-corpo");
    const topo = criar("div", "resultado-topo");
    topo.appendChild(criar("span", "selo-categoria selo-" + op.categoria, CATEGORIAS[op.categoria].nome));
    topo.appendChild(criar("span", "resultado-distancia", formatarDistancia(op.distancia)));
    corpo.appendChild(topo);
    corpo.appendChild(criar("strong", "resultado-nome", op.nome));
    if (op.endereco) corpo.appendChild(criar("span", "resultado-endereco", op.endereco));

    const detalhes = criar("div", "resultado-detalhes");
    const vagas = textoDeVagas(op);
    if (vagas) {
      const chip = criar("span", "resultado-chip", vagas);
      if (op.vagasLivres !== undefined && op.vagasLivres !== null) {
        chip.classList.add(op.vagasLivres <= 0 ? "chip-lotado" : "chip-livre");
      }
      detalhes.appendChild(chip);
    }
    if (op.preco) detalhes.appendChild(criar("span", "resultado-chip", op.preco));
    if (op.horario) detalhes.appendChild(criar("span", "resultado-chip", op.horario));
    if (op.soClientes) detalhes.appendChild(criar("span", "resultado-chip", "Só clientes"));
    if (detalhes.children.length) corpo.appendChild(detalhes);

    corpo.appendChild(criar("small", "resultado-fonte", "Fonte: " + op.fonte));

    const acoes = criar("div", "resultado-acoes");
    const verNoMapa = criar("button", "resultado-ver", "Ver no mapa");
    verNoMapa.type = "button";
    verNoMapa.addEventListener("click", function () {
      mapaSpoty.flyTo([op.lat, op.lng], 17, { duration: 0.8 });
      pinosPorId[op.id].openPopup();
      document.getElementById("vagas").scrollIntoView({ behavior: "smooth", block: "center" });
    });
    const rota = criar("a", "resultado-rota", "Como chegar");
    rota.href = "https://www.google.com/maps/dir/?api=1&destination=" + op.lat + "," + op.lng;
    rota.target = "_blank";
    rota.rel = "noopener";
    acoes.appendChild(verNoMapa);
    acoes.appendChild(rota);

    cartao.appendChild(icone);
    cartao.appendChild(corpo);
    cartao.appendChild(acoes);
    return cartao;
  }

  // ==========================================
  // DEFINIR / LIMPAR DESTINO
  // ==========================================

  // Usada pela busca de endereço e pelo GPS (script.js) e pelo toque no mapa
  window.definirDestino = function (lat, lng, nome) {
    destino = { lat: lat, lng: lng, nome: nome || "Ponto escolhido no mapa" };

    destinoNome.textContent = destino.nome;
    destinoBarra.hidden = false;
    if (tituloMapa) tituloMapa.textContent = "Perto do destino";
    if (mapaDica) mapaDica.textContent = "Toque em outro ponto do mapa para mudar o destino.";

    desenharDestinoERaio();
    agendarBusca();
  };

  // Espera um instante antes de consultar: se a pessoa tocar no mapa
  // várias vezes seguidas, só o último destino é consultado.
  function agendarBusca() {
    clearTimeout(esperaDestino);
    atualizarContador("Procurando opções...");
    mostrarCarregandoLista();
    esperaDestino = setTimeout(buscarPertoDoDestino, 500);
  }

  function limparDestino() {
    destino = null;
    resultados = [];
    buscaAtual++;
    clearTimeout(esperaDestino);
    if (controleOsm) controleOsm.abort();
    if (pinoDestino) pinoDestino.remove();
    if (circuloRaio) circuloRaio.remove();
    pinoDestino = null;
    circuloRaio = null;
    destinoBarra.hidden = true;
    secaoResultados.hidden = true;
    if (tituloMapa) tituloMapa.textContent = "Vagas próximas";
    if (mapaDica) mapaDica.textContent = "Busque um endereço ou toque no mapa para escolher o seu destino.";
    carregarVagasDaArea();
  }

  document.getElementById("destinoLimpar").addEventListener("click", limparDestino);

  // Toque no mapa = escolher destino ali
  mapaSpoty.on("click", function (evento) {
    const lat = evento.latlng.lat;
    const lng = evento.latlng.lng;
    window.definirDestino(lat, lng, "Ponto escolhido no mapa");

    // Descobre o endereço do ponto para mostrar um nome melhor
    fetch("https://nominatim.openstreetmap.org/reverse?format=json&zoom=17&lat=" + lat + "&lon=" + lng,
      { headers: { "Accept-Language": "pt-BR" } })
      .then(function (r) { return r.json(); })
      .then(function (dados) {
        if (!destino || destino.lat !== lat || destino.lng !== lng || !dados || !dados.address) return;
        const a = dados.address;
        const nome = dados.name || [a.road, a.house_number].filter(Boolean).join(", ") || a.suburb;
        if (nome) {
          destino.nome = nome;
          destinoNome.textContent = nome;
        }
      })
      .catch(function () { /* sem nome, tudo bem */ });
  });

  // Escolha do raio: 100 m, 200 m, 500 m, 1 km ou "Personalizar"
  const painelPersonalizado = document.getElementById("raioPersonalizado");
  const deslizante = document.getElementById("raioDeslizante");
  const campoNumero = document.getElementById("raioNumero");
  let esperaRaio = null;

  function marcarBotaoRaio(botaoAtivo) {
    botoesRaio.forEach(function (b) {
      const ativo = b === botaoAtivo;
      b.classList.toggle("ativo", ativo);
      b.setAttribute("aria-checked", ativo ? "true" : "false");
    });
  }

  function aplicarRaio(novoRaio) {
    raio = novoRaio;
    if (destino) {
      desenharDestinoERaio();
      agendarBusca();
    }
  }

  botoesRaio.forEach(function (botao) {
    botao.addEventListener("click", function () {
      marcarBotaoRaio(botao);

      if (botao.dataset.raio === "personalizado") {
        painelPersonalizado.hidden = false;
        deslizante.value = raio;
        campoNumero.value = raio;
        campoNumero.focus();
        botao.textContent = "Personalizar: " + formatarRaio(raio);
        return;
      }

      painelPersonalizado.hidden = true;
      document.getElementById("raioPersonalizadoBotao").textContent = "Personalizar";
      aplicarRaio(Number(botao.dataset.raio));
      if (!destino) mostrarToast("Agora escolha o destino: busque um endereço ou toque no mapa.");
    });
  });

  // Mexer no controle deslizante ou digitar o número: atualiza na hora o
  // texto e o círculo, e só busca de novo quando a pessoa para de mexer.
  function usarRaioPersonalizado(valor, origem) {
    let metros = Math.round(Number(valor) / 10) * 10;
    if (isNaN(metros)) return;
    metros = Math.min(RAIO_MAXIMO, Math.max(RAIO_MINIMO, metros));

    if (origem !== deslizante) deslizante.value = metros;
    if (origem !== campoNumero) campoNumero.value = metros;
    document.getElementById("raioPersonalizadoBotao").textContent = "Personalizar: " + formatarRaio(metros);

    clearTimeout(esperaRaio);
    esperaRaio = setTimeout(function () { aplicarRaio(metros); }, 400);
  }

  deslizante.addEventListener("input", function () { usarRaioPersonalizado(deslizante.value, deslizante); });
  campoNumero.addEventListener("change", function () { usarRaioPersonalizado(campoNumero.value, null); });
  campoNumero.addEventListener("keydown", function (e) {
    if (e.key === "Enter") usarRaioPersonalizado(campoNumero.value, null);
  });

  // Filtro por categoria
  botoesFiltro.forEach(function (botao) {
    botao.addEventListener("click", function () {
      filtro = botao.dataset.categoria;
      botoesFiltro.forEach(function (b) {
        const ativo = b === botao;
        b.classList.toggle("ativo", ativo);
        b.setAttribute("aria-pressed", ativo ? "true" : "false");
      });
      aplicarFiltro();
    });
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
