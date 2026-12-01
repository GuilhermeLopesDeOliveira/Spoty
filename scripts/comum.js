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
