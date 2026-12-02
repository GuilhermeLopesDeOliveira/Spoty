// ==========================================
// SPOTY - FUNÇÕES COMUNS A TODAS AS PÁGINAS
// ==========================================
// Antes, as funções abaixo estavam copiadas em quase todos os arquivos.
// Agora ficam só aqui. Cada página carrega este arquivo ANTES dos outros
// scripts, e todos podem usar mostrarToast() e transicaoPagina().

// ------------------------------------------
// MENSAGEM RÁPIDA NO RODAPÉ (TOAST)
// ------------------------------------------

let temporizadorToast = null;

function mostrarToast(mensagem) {
  const toast = document.getElementById("toast");

  // Página sem a div #toast: usa o alerta do navegador
  if (!toast) {
    alert(mensagem);
    return;
  }

  toast.textContent = mensagem;
  toast.classList.add("show");

  // Se chegar uma mensagem nova, reinicia a contagem
  // (antes, a mensagem nova podia sumir cedo demais)
  clearTimeout(temporizadorToast);
  temporizadorToast = setTimeout(function () {
    toast.classList.remove("show");
  }, 3000);
}

// ------------------------------------------
// TRANSIÇÃO ENTRE PÁGINAS
// ------------------------------------------

function transicaoPagina(event, destino) {
  event.preventDefault();

  const cortina = document.querySelector(".page-transition");

  if (!cortina) {
    window.location.href = destino;
    return;
  }

  cortina.classList.add("active");

  setTimeout(function () {
    window.location.href = destino;
  }, 420);
}

// Remove a cortina assim que a página estiver visível
// (inclui a volta pelo botão do navegador, que não dispara DOMContentLoaded)
window.addEventListener("pageshow", function () {
  const cortina = document.querySelector(".page-transition");

  if (cortina) {
    requestAnimationFrame(function () {
      cortina.classList.remove("active");
    });
  }
});

// ------------------------------------------
// INICIAIS DO NOME (usadas no avatar)
// ------------------------------------------
// Ex.: "Lucas Silva" -> "LS" | "Lucas" -> "LU"

function pegarIniciais(nome) {
  const partes = (nome || "").trim().split(/\s+/);

  if (partes.length === 1) {
    return partes[0].substring(0, 2).toUpperCase();
  }

  const primeiraLetra = partes[0].charAt(0);
  const ultimaLetra = partes[partes.length - 1].charAt(0);

  return (primeiraLetra + ultimaLetra).toUpperCase();
}

// ------------------------------------------
// MOSTRAR / OCULTAR SENHA
// ------------------------------------------

function alternarVisibilidadeSenha(idDoCampo, botao) {
  const campo = document.getElementById(idDoCampo);

  if (campo.type === "password") {
    campo.type = "text";
    botao.textContent = "Ocultar";
  } else {
    campo.type = "password";
    botao.textContent = "Mostrar";
  }
}

// ------------------------------------------
// RODAPÉ (o mesmo em todas as páginas)
// ------------------------------------------
// Cada página só tem <footer class="rodape" id="rodape"></footer>.
// Para mudar um link do rodapé, mude aqui e vale para o site inteiro.

function montarRodape() {
  const rodape = document.getElementById("rodape");
  if (!rodape) return;

  // Páginas dentro de /html/ precisam de "../" para chegar na raiz
  const dentroDeHtml = window.location.pathname.includes("/html/");
  const raiz = dentroDeHtml ? "../" : "";
  const paginas = dentroDeHtml ? "" : "html/";
  const ano = new Date().getFullYear();

  const colunas = [
    {
      titulo: "Spoty",
      links: [
        ["Buscar vagas", raiz + "index.html#vagas"],
        ["Tipos de vaga", raiz + "index.html#tipos"],
        ["Como funciona", raiz + "index.html#como-funciona"],
        ["Depoimentos", raiz + "index.html#depoimentos"]
      ]
    },
    {
      titulo: "Ajuda",
      links: [
        ["Central de ajuda", paginas + "central-ajuda.html"],
        ["Fale conosco", paginas + "fale-conosco.html"],
        ["Meu perfil", paginas + "editar-informacoes.html"]
      ]
    },
    {
      titulo: "Legal",
      links: [
        ["Termos de uso", paginas + "termos-uso.html"],
        ["Privacidade", paginas + "privacidade.html"]
      ]
    }
  ];

  const html = [];
  html.push('<div class="rodape-conteudo">');
  html.push('  <div class="rodape-marca">');
  html.push('    <a class="logo logo-claro" href="' + raiz + 'index.html">Spoty</a>');
  html.push('    <p>Estacionamentos, Zona Azul e vagas gratuitas perto de onde você vai.</p>');
  html.push('    <a class="rodape-cta" href="' + raiz + 'index.html#vagas">Buscar onde estacionar</a>');
  html.push('  </div>');
  colunas.forEach(function (coluna) {
    html.push('  <nav class="rodape-coluna" aria-label="' + coluna.titulo + '">');
    html.push('    <h2>' + coluna.titulo + '</h2>');
    html.push('    <ul>');
    coluna.links.forEach(function (link) {
      html.push('      <li><a href="' + link[1] + '">' + link[0] + '</a></li>');
    });
    html.push('    </ul>');
    html.push('  </nav>');
  });
  html.push('</div>');
  html.push('<div class="rodape-base">');
  html.push('  <p>© ' + ano + ' Spoty. Projeto acadêmico.</p>');
  // A licença dos dados do OpenStreetMap exige este crédito
  html.push('  <p>Dados de mapa © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">colaboradores do OpenStreetMap</a></p>');
  html.push('</div>');

  rodape.innerHTML = html.join("\n");

  // Links internos usam a mesma transição das outras páginas
  rodape.querySelectorAll('a:not([target])').forEach(function (link) {
    link.addEventListener("click", function (evento) {
      if (link.getAttribute("href").includes("#") && link.pathname === window.location.pathname) return;
      transicaoPagina(evento, link.href);
    });
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", montarRodape);
} else {
  montarRodape();
}

// ------------------------------------------
// ERROS DOS DEPOIMENTOS (vindos do filtro do banco)
// ------------------------------------------
// O banco recusa depoimentos com palavras ofensivas, links ou acima do
// limite diário. Aqui o código do erro vira uma mensagem clara.

function mensagemDeErroDoDepoimento(erro) {
  const texto = (erro && erro.message) || "";
  if (texto.includes("CONTEUDO_BLOQUEADO")) {
    return "Não publicamos textos com palavras ofensivas ou preconceituosas. Reescreva e tente de novo.";
  }
  if (texto.includes("LINK_BLOQUEADO")) {
    return "Depoimentos não podem ter links ou endereços de sites. Tire o link e tente de novo.";
  }
  if (texto.includes("LIMITE_DIARIO")) {
    return "Você já publicou 5 depoimentos hoje. Tente de novo amanhã.";
  }
  if (texto.includes("mensagem_check")) {
    return "O depoimento precisa ter entre 10 e 280 caracteres.";
  }
  return "Não foi possível salvar agora. Tente de novo em instantes.";
}
