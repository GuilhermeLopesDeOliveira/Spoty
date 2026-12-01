// ==========================================
// SPOTY - BUSCA DE VAGAS POR DESTINO
// ==========================================
// A pessoa escolhe para onde vai (busca de endereço, toque no mapa ou
// "Usar minha localização") e a distância máxima. O Spoty mostra, dentro
// desse raio, três tipos de opção:
//   - Particular: estacionamentos pagos
//   - Zona Azul:  estacionamento rotativo na rua
//   - Gratuita:   onde dá para parar sem pagar
//
// De onde vêm os dados:
//   1) Tabela "locais_publicos": locais conferidos pela equipe do Spoty.
//   2) OpenStreetMap: estacionamentos e vagas na rua. Para ser rápido,
//      o resultado fica guardado no banco (função "vagas-osm") em
//      "quadros" de ~1 km. O navegador só consulta o OpenStreetMap para
//      os quadros que ainda não foram guardados, e depois guarda o que
//      encontrou. A próxima busca na mesma região sai do banco na hora.
//
// Os resultados aparecem aos poucos: primeiro o que já está pronto,
// depois o que chega do OpenStreetMap.
//
// Depende de: Leaflet, supabaseClient.js e script.js (mapaSpoty).

(function () {
  if (typeof mapaSpoty === "undefined" || !mapaSpoty || typeof L === "undefined") {
    return;
  }

  // ---------- Configurações ----------

  const RAIO_PADRAO = 500;   // metros
  const RAIO_MINIMO = 50;
  const RAIO_MAXIMO = 3000;
  const LIMITE_DE_RESULTADOS = 200;
  const TAMANHO_QUADRO = 0.01; // mesmo valor da função vagas-osm
  const ENDERECO_CACHE = SUPABASE_URL + "/functions/v1/vagas-osm";
  // Consultados um de cada vez (o servidor público limita quem pede demais)
  const SERVIDORES_OVERPASS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter"
  ];
  const TEMPO_LIMITE_POR_SERVIDOR = 12000;
  const CHAVES_RUA = ["parking:both", "parking:left", "parking:right",
    "parking:lane:both", "parking:lane:left", "parking:lane:right"];
  const ETIQUETAS_UTEIS = /^(name|operator|fee|access|parking|capacity|charge|opening_hours|addr:street|addr:housenumber|highway|zone|amenity)$|^parking:/;
  const CATEGORIAS = {
    particular: { nome: "Particular", letra: "P" },
    zona_azul: { nome: "Zona Azul", letra: "Z" },
    gratuita: { nome: "Gratuita", letra: "G" }
  };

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
  let resultados = [];
  let avisos = [];
  let carregandoOsm = false;
  let pinoDestino = null;
  let circuloRaio = null;
  let buscaAtual = 0;
  let esperaDestino = null;
  let controleOsm = null;
  const pinosPorId = {};
  const elementosOsm = {};     // memória da página: quadro -> elementos

  atualizarContador("Escolha um destino");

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

  function caixaDoRaio(lat, lng, metros) {
    const dLat = metros / 111320;
    const dLng = metros / (111320 * Math.cos(lat * Math.PI / 180));
    return { sul: lat - dLat, norte: lat + dLat, oeste: lng - dLng, leste: lng + dLng };
  }

  const indice = function (valor) { return Math.floor(valor / TAMANHO_QUADRO); };
  const nomeDoQuadro = function (i, j) { return i + "_" + j; };

  function quadrosDoRaio(lat, lng, metros) {
    const c = caixaDoRaio(lat, lng, metros);
    const lista = [];
    for (let i = indice(c.sul); i <= indice(c.norte); i++) {
      for (let j = indice(c.oeste); j <= indice(c.leste); j++) lista.push(nomeDoQuadro(i, j));
    }
    return lista;
  }

  // ==========================================
  // FONTE 1: LOCAIS CONFERIDOS PELA EQUIPE
  // ==========================================

  async function buscarLocaisDaEquipe(caixa) {
    const { data, error } = await supabaseClient
      .from("locais_publicos")
      .select("id, categoria, nome, endereco, lat, lng, total_vagas, preco_texto, regras, conferido_em")
      .gte("lat", caixa.sul).lte("lat", caixa.norte)
      .gte("lng", caixa.oeste).lte("lng", caixa.leste)
      .limit(LIMITE_DE_RESULTADOS);

    if (error) {
      console.warn("[Spoty] locais_publicos indisponível:", error.message);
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

  // ==========================================
  // FONTE 2: OPENSTREETMAP (com cache no banco)
  // ==========================================

  // 2a) Pede ao banco o que já está guardado para estes quadros
  async function lerCache(lat, lng, metros, sinal) {
    const url = ENDERECO_CACHE + "?lat=" + lat.toFixed(6) + "&lng=" + lng.toFixed(6) + "&raio=" + metros;
    const resposta = await fetch(url, {
      headers: { apikey: SUPABASE_CHAVE_PUBLICA },
      signal: sinal
    });
    if (!resposta.ok) throw new Error("cache respondeu " + resposta.status);
    return resposta.json(); // { elementos, quadros, faltando }
  }

  // 2b) Consulta o OpenStreetMap só para os quadros que faltam
  async function consultarOverpass(quadros, sinal) {
    const is = quadros.map(function (q) { return Number(q.split("_")[0]); });
    const js = quadros.map(function (q) { return Number(q.split("_")[1]); });
    const sul = Math.min.apply(null, is) * TAMANHO_QUADRO;
    const norte = (Math.max.apply(null, is) + 1) * TAMANHO_QUADRO;
    const oeste = Math.min.apply(null, js) * TAMANHO_QUADRO;
    const leste = (Math.max.apply(null, js) + 1) * TAMANHO_QUADRO;
    const caixa = "(" + [sul, oeste, norte, leste].map(function (n) { return n.toFixed(5); }).join(",") + ")";
    const ruas = CHAVES_RUA.map(function (c) { return 'way["' + c + '"]' + caixa + ";"; }).join("");
    const consulta = "[out:json][timeout:20];(" + 'nwr["amenity"="parking"]' + caixa + ";" + ruas + ");out tags center;";

    let ultimoErro = null;
    for (const servidor of SERVIDORES_OVERPASS) {
      if (sinal.aborted) throw new DOMException("Cancelado", "AbortError");
      const controle = new AbortController();
      const cancelar = function () { controle.abort(); };
      sinal.addEventListener("abort", cancelar);
      const limite = setTimeout(cancelar, TEMPO_LIMITE_POR_SERVIDOR);
      try {
        const resposta = await fetch(servidor, {
          method: "POST",
          body: "data=" + encodeURIComponent(consulta),
          headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" },
          signal: controle.signal
        });
        if (!resposta.ok) throw new Error(servidor + " respondeu " + resposta.status);
        const json = await resposta.json();
        return json.elements || [];
      } catch (erro) {
        if (sinal.aborted) throw erro;
        ultimoErro = erro;
        console.warn("[Spoty] OpenStreetMap falhou em", servidor, erro.message || erro);
      } finally {
        clearTimeout(limite);
        sinal.removeEventListener("abort", cancelar);
      }
    }
    throw ultimoErro || new Error("OpenStreetMap indisponível");
  }

  // Formato compacto (igual ao guardado no banco)
  function simplificar(el) {
    const lat = el.lat !== undefined ? el.lat : el.center && el.center.lat;
    const lng = el.lon !== undefined ? el.lon : el.center && el.center.lon;
    if (lat === undefined || lng === undefined) return null;
    const tags = {};
    Object.keys(el.tags || {}).forEach(function (k) {
      if (ETIQUETAS_UTEIS.test(k)) tags[k] = String(el.tags[k]);
    });
    return { id: el.type + "-" + el.id, lat: lat, lng: lng, tags: tags };
  }

  // 2c) Junta tudo: cache + OpenStreetMap, e guarda o que for novo
  async function buscarOpenStreetMap(lat, lng, metros, sinal) {
    const quadros = quadrosDoRaio(lat, lng, metros);
    let faltando = quadros.filter(function (q) { return !elementosOsm[q]; });

    if (faltando.length > 0) {
      try {
        const cache = await lerCache(lat, lng, metros, sinal);
        const porQuadro = {};
        cache.quadros.forEach(function (q) { if (cache.faltando.indexOf(q) === -1) porQuadro[q] = []; });
        cache.elementos.forEach(function (el) {
          const q = nomeDoQuadro(indice(el.lat), indice(el.lng));
          if (porQuadro[q]) porQuadro[q].push(el);
        });
        Object.keys(porQuadro).forEach(function (q) { elementosOsm[q] = porQuadro[q]; });
        console.info("[Spoty] Cache: " + (cache.quadros.length - cache.faltando.length) + " de " + cache.quadros.length + " quadros já guardados");
      } catch (erro) {
        if (sinal.aborted) throw erro;
        console.warn("[Spoty] Cache indisponível, consultando o OpenStreetMap direto", erro);
      }
      faltando = quadros.filter(function (q) { return !elementosOsm[q]; });
    }

    if (faltando.length > 0) {
      const inicio = performance.now();
      const brutos = await consultarOverpass(faltando, sinal);
      const novos = {};
      faltando.forEach(function (q) { novos[q] = []; });
      brutos.forEach(function (bruto) {
        const el = simplificar(bruto);
        if (!el) return;
        const q = nomeDoQuadro(indice(el.lat), indice(el.lng));
        if (novos[q] && !novos[q].some(function (x) { return x.id === el.id; })) novos[q].push(el);
      });
      Object.keys(novos).forEach(function (q) { elementosOsm[q] = novos[q]; });
      console.info("[Spoty] OpenStreetMap: " + brutos.length + " elementos em " + Math.round(performance.now() - inicio) + " ms");

      // Guarda no banco para as próximas buscas (não precisa esperar)
      fetch(ENDERECO_CACHE, {
        method: "POST",
        headers: { apikey: SUPABASE_CHAVE_PUBLICA, "Content-Type": "application/json" },
        body: JSON.stringify({ quadros: novos })
      }).catch(function (erro) { console.warn("[Spoty] Não foi possível guardar no cache", erro); });
    }

    const lista = [];
    quadros.forEach(function (q) {
      (elementosOsm[q] || []).forEach(function (el) {
        const op = converterOsm(el);
        if (op) lista.push(op);
      });
    });
    return lista;
  }

  // ---------- Classificação dos dados do OpenStreetMap ----------

  function etiquetasDeRua(tags) {
    return Object.keys(tags)
      .filter(function (k) { return /^parking:(lane:|condition:)?(both|left|right)(:|$)/.test(k); })
      .map(function (k) { return k + "=" + tags[k]; })
      .join(";");
  }

  function classificar(tags) {
    const texto = ((tags.name || "") + " " + (tags.operator || "") + " " + (tags.zone || "")).toLowerCase();
    const pareceZonaAzul = /zona azul|rotativ/.test(texto);

    if (tags.highway) {
      const rua = etiquetasDeRua(tags);
      if (/=(no_parking|no_stopping|no|separate)(;|$)/.test(rua) && !/fee=|condition/.test(rua)) return null;
      if (/:fee=yes|condition[^=]*=ticket|condition[^=]*=disc|=ticket/.test(rua) || pareceZonaAzul) return "zona_azul";
      if (/:fee=no|condition[^=]*=free|=free/.test(rua)) return "gratuita";
      return null;
    }

    if (tags.access === "private" || tags.access === "no") return null;
    if (pareceZonaAzul || (tags.parking === "street_side" && tags.fee === "yes")) return "zona_azul";
    if (tags.fee === "no") return "gratuita";
    return "particular";
  }

  function converterOsm(el) {
    const tags = el.tags || {};
    const categoria = classificar(tags);
    if (!categoria) return null;

    let nome = tags.name || null;
    if (tags.highway) nome = "Vagas na rua" + (tags.name ? " — " + tags.name : "");
    else if (!nome) nome = categoria === "gratuita" ? "Estacionamento gratuito" : "Estacionamento";

    let preco = null;
    if (categoria === "gratuita") preco = "Gratuito";
    else if (tags.charge) preco = tags.charge;
    else if (categoria === "zona_azul") preco = "Rotativo pago — confira a placa";
    else if (tags.fee === "yes") preco = "Pago (valor não informado)";
    else preco = "Cobrança não informada";

    const endereco = [tags["addr:street"], tags["addr:housenumber"]].filter(Boolean).join(", ");

    return {
      id: "osm-" + el.id,
      categoria: categoria,
      fonte: "OpenStreetMap",
      nome: nome,
      endereco: endereco || null,
      lat: el.lat,
      lng: el.lng,
      preco: preco,
      horario: tags.opening_hours || null,
      totalVagas: tags.capacity ? parseInt(tags.capacity, 10) || null : null,
      soClientes: tags.access === "customers"
    };
  }

  // ==========================================
  // PINOS E BALÕES
  // ==========================================

  function textoDeVagas(op) {
    return op.totalVagas ? op.totalVagas + " vagas" : null;
  }

  function montarPopup(op) {
    const caixa = criar("div", "popup-vaga");
    caixa.appendChild(criar("span", "selo-categoria selo-" + op.categoria, CATEGORIAS[op.categoria].nome));
    caixa.appendChild(criar("strong", "popup-vaga-nome", op.nome));
    if (op.endereco) caixa.appendChild(criar("span", "popup-vaga-endereco", op.endereco));
    caixa.appendChild(criar("span", "popup-vaga-distancia", formatarDistancia(op.distancia) + " do destino"));
    if (textoDeVagas(op)) caixa.appendChild(criar("span", "popup-vaga-info", textoDeVagas(op)));
    if (op.preco) caixa.appendChild(criar("span", "popup-vaga-info", op.preco));
    if (op.horario) caixa.appendChild(criar("span", "popup-vaga-info", op.horario));
    if (op.soClientes) caixa.appendChild(criar("span", "popup-vaga-info", "Só para clientes do local"));

    let origem = "Fonte: " + op.fonte;
    if (op.conferidoEm) origem = "Conferido pelo Spoty em " + new Date(op.conferidoEm + "T12:00:00").toLocaleDateString("pt-BR");
    caixa.appendChild(criar("small", "popup-vaga-atualizado", origem));

    const rota = criar("a", "popup-vaga-rota", "Como chegar");
    rota.href = "https://www.google.com/maps/dir/?api=1&destination=" + op.lat + "," + op.lng;
    rota.target = "_blank";
    rota.rel = "noopener";
    caixa.appendChild(rota);
    return caixa;
  }

  function pinoDe(op) {
    if (pinosPorId[op.id]) return pinosPorId[op.id];
    const icone = L.divIcon({
      className: "pino-vaga pino-" + op.categoria,
      html: "<span><b>" + CATEGORIAS[op.categoria].letra + "</b></span>",
      iconSize: [36, 36],
      iconAnchor: [18, 36],
      popupAnchor: [0, -34]
    });
    pinosPorId[op.id] = L.marker([op.lat, op.lng], {
      icon: icone,
      title: op.nome,
      alt: CATEGORIAS[op.categoria].nome + ": " + op.nome
    }).bindPopup(function () { return montarPopup(op); });
    return pinosPorId[op.id];
  }

  // ==========================================
  // BUSCA AO REDOR DO DESTINO
  // ==========================================

  function desenharDestinoERaio() {
    if (pinoDestino) pinoDestino.remove();
    if (circuloRaio) circuloRaio.remove();

    // Tira o pino antigo do script.js (busca/GPS): o destino tem o seu próprio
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
      fillOpacity: 0.05,
      interactive: false
    }).addTo(mapaSpoty);

    pinoDestino = L.marker([destino.lat, destino.lng], {
      icon: L.divIcon({ className: "pino-destino", html: "<span></span>", iconSize: [26, 26], iconAnchor: [13, 13] }),
      title: "Destino: " + destino.nome,
      zIndexOffset: 1000
    }).addTo(mapaSpoty);

    mapaSpoty.fitBounds(circuloRaio.getBounds(), { padding: [16, 16] });
  }

  // Espera um instante: vários toques seguidos = uma busca só
  function agendarBusca() {
    clearTimeout(esperaDestino);
    if (controleOsm) controleOsm.abort();
    resultados = [];
    avisos = [];
    carregandoOsm = true;
    atualizarTela();
    esperaDestino = setTimeout(buscarPertoDoDestino, 300);
  }

  function noRaio(lista) {
    return lista
      .map(function (op) {
        op.distancia = distanciaEmMetros(destino.lat, destino.lng, op.lat, op.lng);
        return op;
      })
      .filter(function (op) { return op.distancia <= raio; });
  }

  async function buscarPertoDoDestino() {
    const minhaBusca = ++buscaAtual;
    const controle = new AbortController();
    controleOsm = controle;
    const lat = destino.lat;
    const lng = destino.lng;

    // 1) Locais da equipe (rápido): aparece logo
    const daEquipe = noRaio(await buscarLocaisDaEquipe(caixaDoRaio(lat, lng, raio)));
    if (minhaBusca !== buscaAtual) return;
    resultados = daEquipe;
    atualizarTela();

    // 2) OpenStreetMap (do banco, quando já guardado; senão, consulta)
    try {
      const doOsm = noRaio(await buscarOpenStreetMap(lat, lng, raio, controle.signal));
      if (minhaBusca !== buscaAtual) return;
      // Ignora pontos do OpenStreetMap que a equipe já cadastrou (mesmo tipo a menos de 40 m)
      const novos = doOsm.filter(function (o) {
        return !daEquipe.some(function (p) {
          return p.categoria === o.categoria && distanciaEmMetros(p.lat, p.lng, o.lat, o.lng) < 40;
        });
      });
      resultados = daEquipe.concat(novos);
    } catch (erro) {
      if (controle.signal.aborted || minhaBusca !== buscaAtual) return;
      console.warn("[Spoty] OpenStreetMap falhou:", erro);
      avisos = [{
        texto: "O OpenStreetMap (fonte da maioria dos estacionamentos e vagas) não respondeu agora. Espere alguns segundos e tente de novo.",
        tentarDeNovo: true
      }];
    }

    carregandoOsm = false;
    atualizarTela();
  }

  // ==========================================
  // TELA: PINOS, CONTAGENS E LISTA
  // ==========================================

  function atualizarTela() {
    if (!destino) return;

    resultados.sort(function (a, b) { return a.distancia - b.distancia; });
    if (resultados.length > LIMITE_DE_RESULTADOS) resultados = resultados.slice(0, LIMITE_DE_RESULTADOS);

    const visiveis = resultados.filter(function (op) { return filtro === "todas" || op.categoria === filtro; });

    camadaVagas.clearLayers();
    visiveis.forEach(function (op) { pinoDe(op).addTo(camadaVagas); });

    const contar = function (cat) { return resultados.filter(function (op) { return op.categoria === cat; }).length; };
    document.getElementById("contaTodas").textContent = resultados.length;
    document.getElementById("contaParticular").textContent = contar("particular");
    document.getElementById("contaZona_azul").textContent = contar("zona_azul");
    document.getElementById("contaGratuita").textContent = contar("gratuita");

    const total = resultados.length + (resultados.length === 1 ? " opção" : " opções") + " até " + formatarRaio(raio);
    if (carregandoOsm) {
      atualizarContador(resultados.length ? total + " · buscando mais..." : "Procurando opções...");
    } else {
      atualizarContador(resultados.length ? total : "Nenhuma opção até " + formatarRaio(raio));
    }
    tituloResultados.textContent = resultados.length
      ? total + " do destino"
      : (carregandoOsm ? "Procurando opções perto do destino..." : "Nenhuma opção até " + formatarRaio(raio) + " do destino");

    montarLista(visiveis);
  }

  function montarLista(visiveis) {
    secaoResultados.hidden = false;
    listaResultados.innerHTML = "";

    avisos.forEach(function (aviso) {
      const caixa = criar("div", "resultados-aviso");
      caixa.appendChild(criar("span", "", aviso.texto));
      if (aviso.tentarDeNovo) {
        const botao = criar("button", "resultados-tentar", "Tentar de novo");
        botao.type = "button";
        botao.addEventListener("click", function () { if (destino) agendarBusca(); });
        caixa.appendChild(botao);
      }
      listaResultados.appendChild(caixa);
    });

    visiveis.forEach(function (op) { listaResultados.appendChild(montarCartao(op)); });

    if (carregandoOsm) {
      const carregando = criar("div", "resultados-carregando");
      carregando.appendChild(criar("span", "resultados-girando"));
      carregando.appendChild(criar("span", "", visiveis.length
        ? "Buscando mais opções no OpenStreetMap..."
        : "Procurando estacionamentos, Zona Azul e vagas gratuitas..."));
      listaResultados.appendChild(carregando);
      return;
    }

    if (visiveis.length === 0 && avisos.length === 0) {
      const vazio = criar("div", "resultados-vazio");
      vazio.appendChild(criar("strong", "", resultados.length === 0
        ? "Não encontramos opções até " + formatarRaio(raio) + "."
        : "Nenhuma opção deste tipo até " + formatarRaio(raio) + "."));
      vazio.appendChild(criar("span", "", raio < RAIO_MAXIMO
        ? "Tente aumentar a distância máxima."
        : "Os dados desta região ainda são poucos."));
      listaResultados.appendChild(vazio);
    }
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
    if (textoDeVagas(op)) detalhes.appendChild(criar("span", "resultado-chip", textoDeVagas(op)));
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
      pinoDe(op).openPopup();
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

  function limparDestino() {
    destino = null;
    resultados = [];
    avisos = [];
    buscaAtual++;
    clearTimeout(esperaDestino);
    if (controleOsm) controleOsm.abort();
    if (pinoDestino) pinoDestino.remove();
    if (circuloRaio) circuloRaio.remove();
    pinoDestino = null;
    circuloRaio = null;
    camadaVagas.clearLayers();
    destinoBarra.hidden = true;
    secaoResultados.hidden = true;
    if (tituloMapa) tituloMapa.textContent = "Vagas próximas";
    if (mapaDica) mapaDica.textContent = "Busque um endereço ou toque no mapa para escolher o seu destino.";
    atualizarContador("Escolha um destino");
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

  // ==========================================
  // DISTÂNCIA: 100 m, 200 m, 500 m, 1 km ou "Personalizar"
  // ==========================================

  const painelPersonalizado = document.getElementById("raioPersonalizado");
  const deslizante = document.getElementById("raioDeslizante");
  const campoNumero = document.getElementById("raioNumero");
  const botaoPersonalizar = document.getElementById("raioPersonalizadoBotao");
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
      botaoPersonalizar.textContent = "Personalizar";
      aplicarRaio(Number(botao.dataset.raio));
      if (!destino) mostrarToast("Agora escolha o destino: busque um endereço ou toque no mapa.");
    });
  });

  function usarRaioPersonalizado(valor, origem) {
    let metros = Math.round(Number(valor) / 10) * 10;
    if (isNaN(metros)) return;
    metros = Math.min(RAIO_MAXIMO, Math.max(RAIO_MINIMO, metros));

    if (origem !== deslizante) deslizante.value = metros;
    if (origem !== campoNumero) campoNumero.value = metros;
    botaoPersonalizar.textContent = "Personalizar: " + formatarRaio(metros);

    clearTimeout(esperaRaio);
    esperaRaio = setTimeout(function () { aplicarRaio(metros); }, 400);
  }

  deslizante.addEventListener("input", function () { usarRaioPersonalizado(deslizante.value, deslizante); });
  campoNumero.addEventListener("change", function () { usarRaioPersonalizado(campoNumero.value, null); });
  campoNumero.addEventListener("keydown", function (e) {
    if (e.key === "Enter") usarRaioPersonalizado(campoNumero.value, null);
  });

  // ==========================================
  // FILTRO POR CATEGORIA
  // ==========================================

  botoesFiltro.forEach(function (botao) {
    botao.addEventListener("click", function () {
      filtro = botao.dataset.categoria;
      botoesFiltro.forEach(function (b) {
        const ativo = b === botao;
        b.classList.toggle("ativo", ativo);
        b.setAttribute("aria-pressed", ativo ? "true" : "false");
      });
      atualizarTela();
    });
  });
})();
