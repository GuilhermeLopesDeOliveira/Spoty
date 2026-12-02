// ==========================================
// SPOTY - MEUS DEPOIMENTOS (aba de Meu perfil)
// ==========================================
// Lista todos os depoimentos da pessoa, do mais novo ao mais antigo.
// Cada um pode ser editado ali mesmo (nota, cidade e texto) ou excluído,
// com uma confirmação no próprio cartão (sem janelas do navegador).
// O banco passa a edição pelo mesmo filtro de palavras ofensivas e links.

(function () {
  const lista = document.getElementById("meusLista");
  const vazio = document.getElementById("meusVazio");
  const carregando = document.getElementById("meusCarregando");
  if (!lista) return;

  let usuarioId = null;
  let depoimentos = [];

  function formatarData(iso) {
    if (!iso) return "";
    return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
  }

  function estrelas(nota) {
    return "★".repeat(nota) + "☆".repeat(5 - nota);
  }

  function criar(tag, classe, texto) {
    const el = document.createElement(tag);
    if (classe) el.className = classe;
    if (texto !== undefined) el.textContent = texto;
    return el;
  }

  // ---------- Cartão em modo leitura ----------
  function montarCartao(dep) {
    const item = criar("li", "meu-depoimento");
    item.dataset.id = dep.id;

    const topo = criar("div", "meu-depoimento-topo");
    const nota = criar("span", "meu-depoimento-nota", estrelas(dep.nota));
    nota.setAttribute("aria-label", dep.nota + " de 5 estrelas");
    topo.appendChild(nota);

    let info = "Publicado em " + formatarData(dep.created_at);
    if (dep.atualizado_em) info += " · editado em " + formatarData(dep.atualizado_em);
    topo.appendChild(criar("span", "meu-depoimento-data", info));
    item.appendChild(topo);

    item.appendChild(criar("p", "meu-depoimento-texto", dep.mensagem));
    if (dep.cidade) item.appendChild(criar("p", "meu-depoimento-cidade", dep.cidade));

    const acoes = criar("div", "meu-depoimento-acoes");
    const editar = criar("button", "btn-secundario btn-pequeno", "Editar");
    editar.type = "button";
    editar.addEventListener("click", function () { abrirEdicao(item, dep); });
    const excluir = criar("button", "meu-depoimento-excluir", "Excluir");
    excluir.type = "button";
    excluir.addEventListener("click", function () { pedirConfirmacao(item, dep, acoes); });
    acoes.appendChild(editar);
    acoes.appendChild(excluir);
    item.appendChild(acoes);

    return item;
  }

  // ---------- Exclusão com confirmação no cartão ----------
  function pedirConfirmacao(item, dep, acoes) {
    const caixa = criar("div", "meu-depoimento-confirmar");
    caixa.setAttribute("role", "alert");
    caixa.appendChild(criar("p", "", "Excluir este depoimento? Não dá para desfazer."));

    const sim = criar("button", "btn-perigo btn-pequeno", "Excluir depoimento");
    sim.type = "button";
    const nao = criar("button", "btn-secundario btn-pequeno", "Manter");
    nao.type = "button";

    const botoes = criar("div", "meu-depoimento-acoes");
    botoes.appendChild(sim);
    botoes.appendChild(nao);
    caixa.appendChild(botoes);

    acoes.hidden = true;
    item.appendChild(caixa);
    nao.focus();

    nao.addEventListener("click", function () {
      caixa.remove();
      acoes.hidden = false;
      acoes.querySelector(".meu-depoimento-excluir").focus();
    });

    sim.addEventListener("click", async function () {
      sim.disabled = true;
      nao.disabled = true;
      const { error } = await supabaseClient
        .from("feedbacks")
        .delete()
        .eq("id", dep.id)
        .eq("user_id", usuarioId);

      if (error) {
        console.error("Erro ao excluir depoimento:", error);
        mostrarToast("Não foi possível excluir agora. Tente de novo em instantes.");
        sim.disabled = false;
        nao.disabled = false;
        return;
      }

      depoimentos = depoimentos.filter(function (d) { return d.id !== dep.id; });
      mostrarToast("Depoimento excluído.");
      desenhar();
    });
  }

  // ---------- Edição no próprio cartão ----------
  function abrirEdicao(item, dep) {
    let notaEscolhida = dep.nota;
    const form = criar("form", "meu-depoimento-form");
    form.noValidate = true;
    const base = "editar-" + dep.id;

    // Nota
    const grupoNota = criar("div", "form-group");
    const rotuloNota = criar("label", "", "Nota");
    rotuloNota.id = base + "-nota";
    const estrelasEl = criar("div", "feedback-nota");
    estrelasEl.setAttribute("role", "radiogroup");
    estrelasEl.setAttribute("aria-labelledby", rotuloNota.id);
    const botoes = [];
    for (let n = 1; n <= 5; n++) {
      const b = criar("button", "", "★");
      b.type = "button";
      b.setAttribute("role", "radio");
      b.setAttribute("aria-label", n + (n === 1 ? " estrela" : " estrelas"));
      b.dataset.nota = n;
      b.addEventListener("click", function () { marcar(n); });
      botoes.push(b);
      estrelasEl.appendChild(b);
    }
    function marcar(n) {
      notaEscolhida = n;
      botoes.forEach(function (b) {
        const v = Number(b.dataset.nota);
        b.classList.toggle("ativa", v <= n);
        b.setAttribute("aria-checked", v === n ? "true" : "false");
      });
    }
    marcar(dep.nota);
    grupoNota.appendChild(rotuloNota);
    grupoNota.appendChild(estrelasEl);

    // Cidade
    const grupoCidade = criar("div", "form-group");
    const rotuloCidade = criar("label", "", "Cidade (opcional)");
    rotuloCidade.htmlFor = base + "-cidade";
    const cidade = document.createElement("input");
    cidade.type = "text";
    cidade.id = base + "-cidade";
    cidade.maxLength = 60;
    cidade.value = dep.cidade || "";
    grupoCidade.appendChild(rotuloCidade);
    grupoCidade.appendChild(cidade);

    // Texto
    const grupoTexto = criar("div", "form-group");
    const rotuloTexto = criar("label", "", "Depoimento");
    rotuloTexto.htmlFor = base + "-texto";
    const texto = document.createElement("textarea");
    texto.id = base + "-texto";
    texto.maxLength = 280;
    texto.rows = 4;
    texto.value = dep.mensagem;
    const contador = criar("small", "", texto.value.length + "/280");
    texto.addEventListener("input", function () { contador.textContent = texto.value.length + "/280"; });
    grupoTexto.appendChild(rotuloTexto);
    grupoTexto.appendChild(texto);
    grupoTexto.appendChild(contador);

    const erro = criar("p", "conta-status conta-status-erro");
    erro.setAttribute("aria-live", "polite");

    const acoes = criar("div", "meu-depoimento-acoes");
    const salvar = criar("button", "btn-principal btn-pequeno", "Salvar alterações");
    salvar.type = "submit";
    const cancelar = criar("button", "btn-secundario btn-pequeno", "Cancelar");
    cancelar.type = "button";
    acoes.appendChild(salvar);
    acoes.appendChild(cancelar);

    form.appendChild(grupoNota);
    form.appendChild(grupoCidade);
    form.appendChild(grupoTexto);
    form.appendChild(erro);
    form.appendChild(acoes);

    item.replaceChildren(form);
    item.classList.add("editando");
    texto.focus();

    cancelar.addEventListener("click", function () {
      const novo = montarCartao(dep);
      item.replaceWith(novo);
      novo.querySelector(".btn-secundario").focus();
    });

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      const mensagem = texto.value.trim();
      const cidadeValor = cidade.value.trim();

      if (mensagem.length < 10) {
        erro.textContent = "Escreva pelo menos 10 caracteres.";
        texto.focus();
        return;
      }

      salvar.disabled = true;
      erro.textContent = "";

      const { data, error } = await supabaseClient
        .from("feedbacks")
        .update({ nota: notaEscolhida, mensagem: mensagem, cidade: cidadeValor === "" ? null : cidadeValor })
        .eq("id", dep.id)
        .eq("user_id", usuarioId)
        .select("id, nota, mensagem, cidade, created_at, atualizado_em")
        .single();

      salvar.disabled = false;

      if (error) {
        console.error("Erro ao editar depoimento:", error);
        erro.textContent = mensagemDeErroDoDepoimento(error);
        texto.focus();
        return;
      }

      const indice = depoimentos.findIndex(function (d) { return d.id === dep.id; });
      if (indice >= 0) depoimentos[indice] = data;
      const novo = montarCartao(data);
      item.replaceWith(novo);
      novo.querySelector(".btn-secundario").focus();
      mostrarToast("Alterações salvas.");
    });
  }

  function desenhar() {
    carregando.hidden = true;
    lista.replaceChildren();
    depoimentos.forEach(function (dep) { lista.appendChild(montarCartao(dep)); });
    lista.hidden = depoimentos.length === 0;
    vazio.hidden = depoimentos.length !== 0;
  }

  async function carregar() {
    const conta = await contaPronta;
    if (!conta) return;
    usuarioId = conta.session.user.id;

    const { data, error } = await supabaseClient
      .from("feedbacks")
      .select("id, nota, mensagem, cidade, created_at, atualizado_em")
      .eq("user_id", usuarioId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Erro ao carregar meus depoimentos:", error);
      carregando.textContent = "Não foi possível carregar seus depoimentos. Recarregue a página para tentar de novo.";
      return;
    }

    depoimentos = data || [];
    desenhar();
  }

  carregar();
})();
