// ==========================================
// SPOTY - FALE CONOSCO
// ==========================================

const contatoForm = document.getElementById("contatoForm");

if (contatoForm) {
  contatoForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const nome = document.getElementById("nomeContato").value.trim();
    const email = document.getElementById("emailContato").value.trim();
    const mensagem = document.getElementById("mensagemContato").value.trim();

    if (nome === "") {
      mostrarToast("Digite seu nome completo.");
      return;
    }

    if (email === "") {
      mostrarToast("Digite seu e-mail.");
      return;
    }

    if (mensagem === "") {
      mostrarToast("Escreva uma mensagem antes de enviar.");
      return;
    }

    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      mostrarToast("Digite um e-mail válido.");
      return;
    }

    const botaoEnviar = contatoForm.querySelector("button[type='submit']");
    if (botaoEnviar) botaoEnviar.disabled = true;

    // Antes o envio era só simulado (console.log). Agora a mensagem é
    // gravada na tabela "contatos" e aparece no painel do Supabase.
    const { error } = await supabaseClient
      .from("contatos")
      .insert({ nome: nome, email: email, mensagem: mensagem });

    if (botaoEnviar) botaoEnviar.disabled = false;

    if (error) {
      console.error("Erro ao enviar contato:", error);
      mostrarToast("Não foi possível enviar agora. Tente novamente em instantes.");
      return;
    }

    mostrarToast(`Mensagem enviada! Em breve entraremos em contato, ${nome}.`);

    contatoForm.reset();
  });
}
