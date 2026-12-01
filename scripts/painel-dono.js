// ==========================================
// SPOTY - PAINEL DO DONO
// ==========================================
// O cabeçalho (avatar, menu, "Sair") é montado pelo sessao.js.
// Este arquivo protege a página, mostra os dados do dono e permite
// cadastrar estacionamentos e atualizar as vagas livres de cada um.
//
// Regras de acesso:
// - Ninguém logado        -> login.html
// - Logado, mas é cliente -> virar-dono.html (para fazer o upgrade)
// - Logado e é dono       -> mostra o painel

let donoId = null;

async function carregarPainel() {
  const { data: { session } } = await supabaseClient.auth.getSession();

  if (!session) {
    window.location.href = "login.html";
    return;
  }

  const { data: dono, error } = await supabaseClient
    .from("donos")
    .select("tipo_documento, documento, nome_fantasia, criado_em")
    .eq("id", session.user.id)
    .maybeSingle();

  if (error) {
    console.error("Erro ao carregar o painel:", error);
    mostrarToast("Não foi possível carregar o painel agora.");
    return;
  }

  // É cliente: leva para o formulário de upgrade
  if (!dono) {
    window.location.href = "virar-dono.html";
    return;
  }

  const rotulo = dono.tipo_documento === "cnpj" ? "CNPJ" : "CPF";

  // Mostra só o final do documento, para não expor o número inteiro na tela
  const finalDocumento = dono.documento.slice(-4);

  document.getElementById("painelTitulo").textContent = dono.nome_fantasia;
  document.getElementById("painelNomeFantasia").textContent = dono.nome_fantasia;
  document.getElementById("painelDocumentoRotulo").textContent = rotulo;
  document.getElementById("painelDocumento").textContent = "•••• " + finalDocumento;

  if (dono.criado_em) {
    document.getElementById("painelDesde").textContent =
      new Date(dono.criado_em).toLocaleDateString("pt-BR");
  }

  donoId = session.user.id;
  carregarEstacionamentos();
}

carregarPainel();

// Se a pessoa clicar em "Sair" (ou a sessão acabar), sai do painel também
supabaseClient.auth.onAuthStateChange(function (evento) {
  if (evento === "SIGNED_OUT") {
    window.location.href = "login.html";
  }
});

// ==========================================
// MEUS ESTACIONAMENTOS
// ==========================================

const listaEstacionamentos = document.getElementById("listaEstacionamentos");
const estacionamentoForm = document.getElementById("estacionamentoForm");
const botaoAbrirForm = document.getElementById("abrirNovoEstacionamento");

function criarElemento(tag, classe, texto) {
  const el = document.createElement(tag);
  if (classe) el.className = classe;
  if (texto !== undefined) el.textContent = texto;
  return el;
}

async function carregarEstacionamentos() {
  const { data, error } = await supabaseClient
    .from("estacionamentos")
    .select("id, nome, endereco, lat, lng, total_vagas, vagas_livres, preco_hora, horario, ativo, atualizado_em")
    .eq("dono_id", donoId)
    .order("criado_em", { ascending: true });

  listaEstacionamentos.innerHTML = "";

  if (error) {
    console.error("Erro ao carregar estacionamentos:", error);
    listaEstacionamentos.appendChild(
      criarElemento("p", "painel-vazio", "Não foi possível carregar seus estacionamentos agora.")
    );
    return;
  }

  if (data.length === 0) {
    listaEstacionamentos.appendChild(
      criarElemento("p", "painel-vazio", "Você ainda não cadastrou nenhum estacionamento. Toque em \u201C+ Cadastrar\u201D para aparecer no mapa.")
    );
    return;
  }

  data.forEach(function (est) {
    listaEstacionamentos.appendChild(montarCartaoEstacionamento(est));
  });
}

function montarCartaoEstacionamento(est) {
  const cartao = criarElemento("article", "est-cartao" + (est.ativo ? "" : " est-pausado"));

  const info = criarElemento("div", "est-info");
  info.appendChild(criarElemento("strong", "", est.nome));
  info.appendChild(criarElemento("span", "", est.endereco));

  const detalhes = [];
  detalhes.push(
    est.preco_hora === null
      ? "Preço não informado"
      : Number(est.preco_hora).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) + "/hora"
  );
  if (est.horario) detalhes.push(est.horario);
  if (!est.ativo) detalhes.push("Fora do mapa");
  info.appendChild(criarElemento("small", "", detalhes.join(" · ")));

  // Contador de vagas livres com botões - e +
  const controle = criarElemento("div", "est-vagas");
  const menos = criarElemento("button", "est-botao", "\u2212");
  const valor = criarElemento("output", "est-valor", est.vagas_livres + "/" + est.total_vagas);
  const mais = criarElemento("button", "est-botao", "+");
  menos.type = "button";
  mais.type = "button";
  menos.setAttribute("aria-label", "Uma vaga livre a menos");
  mais.setAttribute("aria-label", "Uma vaga livre a mais");
  valor.setAttribute("aria-label", "Vagas livres");
  menos.disabled = est.vagas_livres <= 0;
  mais.disabled = est.vagas_livres >= est.total_vagas;

  menos.addEventListener("click", function () {
    alterarVagasLivres(est, est.vagas_livres - 1);
  });
  mais.addEventListener("click", function () {
    alterarVagasLivres(est, est.vagas_livres + 1);
  });

  controle.appendChild(menos);
  controle.appendChild(valor);
  controle.appendChild(mais);

  // Ações
  const acoes = criarElemento("div", "est-acoes");

  const verNoMapa = criarElemento("a", "", "Ver no mapa");
  verNoMapa.href = "../index.html?lat=" + est.lat + "&lng=" + est.lng;

  const pausar = criarElemento("button", "", est.ativo ? "Tirar do mapa" : "Mostrar no mapa");
  pausar.type = "button";
  pausar.addEventListener("click", async function () {
    const { error } = await supabaseClient
      .from("estacionamentos")
      .update({ ativo: !est.ativo })
      .eq("id", est.id);

    if (error) {
      mostrarToast("Não foi possível alterar agora.");
      return;
    }
    mostrarToast(est.ativo ? "Estacionamento retirado do mapa." : "Estacionamento de volta ao mapa.");
    carregarEstacionamentos();
  });

  const excluir = criarElemento("button", "est-excluir", "Excluir");
  excluir.type = "button";
  excluir.addEventListener("click", async function () {
    if (!confirm("Excluir \u201C" + est.nome + "\u201D? Essa ação não pode ser desfeita.")) {
      return;
    }
    const { error } = await supabaseClient
      .from("estacionamentos")
      .delete()
      .eq("id", est.id);

    if (error) {
      mostrarToast("Não foi possível excluir agora.");
      return;
    }
    mostrarToast("Estacionamento excluído.");
    carregarEstacionamentos();
  });

  acoes.appendChild(verNoMapa);
  acoes.appendChild(pausar);
  acoes.appendChild(excluir);

  cartao.appendChild(info);
  cartao.appendChild(controle);
  cartao.appendChild(acoes);

  return cartao;
}

async function alterarVagasLivres(est, novoValor) {
  if (novoValor < 0 || novoValor > est.total_vagas) {
    return;
  }

  const { error } = await supabaseClient
    .from("estacionamentos")
    .update({ vagas_livres: novoValor })
    .eq("id", est.id);

  if (error) {
    console.error("Erro ao atualizar vagas:", error);
    mostrarToast("Não foi possível atualizar as vagas agora.");
    return;
  }

  carregarEstacionamentos();
}

// ---------- Formulário de novo estacionamento ----------

// Transforma o endereço em latitude/longitude (Nominatim / OpenStreetMap)
async function buscarCoordenadas(endereco) {
  const url = "https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&q=" +
    encodeURIComponent(endereco);

  const resposta = await fetch(url, { headers: { "Accept-Language": "pt-BR" } });
  const dados = await resposta.json();

  if (!dados || dados.length === 0) {
    return null;
  }

  return { lat: parseFloat(dados[0].lat), lng: parseFloat(dados[0].lon) };
}

if (botaoAbrirForm && estacionamentoForm) {
  botaoAbrirForm.addEventListener("click", function () {
    estacionamentoForm.hidden = !estacionamentoForm.hidden;
    if (!estacionamentoForm.hidden) {
      document.getElementById("estNome").focus();
    }
  });

  document.getElementById("cancelarEstacionamento").addEventListener("click", function () {
    estacionamentoForm.reset();
    estacionamentoForm.hidden = true;
  });

  estacionamentoForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const nome = document.getElementById("estNome").value.trim();
    const endereco = document.getElementById("estEndereco").value.trim();
    const total = parseInt(document.getElementById("estTotal").value, 10);
    const livres = parseInt(document.getElementById("estLivres").value, 10);
    const precoTexto = document.getElementById("estPreco").value.trim();
    const horario = document.getElementById("estHorario").value.trim();

    if (nome.length < 2) {
      mostrarToast("Digite o nome do estacionamento.");
      return;
    }
    if (endereco.length < 5) {
      mostrarToast("Digite o endereço completo.");
      return;
    }
    if (isNaN(total) || total < 1) {
      mostrarToast("O total de vagas precisa ser pelo menos 1.");
      return;
    }
    if (isNaN(livres) || livres < 0 || livres > total) {
      mostrarToast("As vagas livres precisam estar entre 0 e o total.");
      return;
    }

    const botaoSalvar = document.getElementById("salvarEstacionamento");
    botaoSalvar.disabled = true;
    mostrarToast("Localizando o endereço no mapa...");

    let coordenadas = null;
    try {
      coordenadas = await buscarCoordenadas(endereco);
    } catch (erro) {
      console.error("Erro ao localizar endereço:", erro);
    }

    if (!coordenadas) {
      botaoSalvar.disabled = false;
      mostrarToast("Não encontramos esse endereço. Inclua número, bairro e cidade.");
      return;
    }

    const { error } = await supabaseClient
      .from("estacionamentos")
      .insert({
        dono_id: donoId,
        nome: nome,
        endereco: endereco,
        lat: coordenadas.lat,
        lng: coordenadas.lng,
        total_vagas: total,
        vagas_livres: livres,
        preco_hora: precoTexto === "" ? null : Number(precoTexto),
        horario: horario === "" ? null : horario
      });

    botaoSalvar.disabled = false;

    if (error) {
      console.error("Erro ao cadastrar estacionamento:", error);
      if (error.code === "PGRST205" || error.code === "42P01") {
        mostrarToast("A tabela de estacionamentos ainda não foi criada no Supabase.");
      } else {
        mostrarToast("Não foi possível salvar. Confira os dados e tente de novo.");
      }
      return;
    }

    mostrarToast("Pronto! Seu estacionamento já aparece no mapa.");
    estacionamentoForm.reset();
    estacionamentoForm.hidden = true;
    carregarEstacionamentos();
  });
}
