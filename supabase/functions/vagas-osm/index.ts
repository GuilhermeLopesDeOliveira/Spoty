// ==========================================================
// SPOTY - Função "vagas-osm" (Supabase Edge Function)
// ==========================================================
// CACHE COMPARTILHADO dos dados do OpenStreetMap (estacionamentos e
// vagas na rua), dividido em "quadros" de 0,01° (~1,1 km).
//
// Por que existe: consultar o OpenStreetMap a cada busca é lento e o
// servidor público limita quem pede demais. Os servidores do Supabase
// são bloqueados por ele, então quem consulta o OpenStreetMap é o
// NAVEGADOR, e só para os quadros que ainda não estão guardados.
// Depois ele manda o resultado para cá e a próxima busca na mesma
// região (de qualquer pessoa) sai do banco na hora.
//
// GET  ?lat=&lng=&raio=   -> devolve o que já está guardado e quais
//                            quadros faltam
// POST { quadros: { "i_j": [elementos] } } -> guarda quadros que
//                            ainda não estavam guardados
//
// Autenticação: a chave pública (anon) do Spoty ("apikey").
// ==========================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const TAMANHO_QUADRO = 0.01;
const VALIDADE_DIAS = 7;
const RAIO_MAXIMO = 3000;
const MAX_QUADROS = 64;
const MAX_ELEMENTOS_POR_QUADRO = 1500;
// Só guardamos as etiquetas que o site usa (deixa o cache pequeno e limpo)
const ETIQUETAS_UTEIS = /^(name|operator|fee|access|parking|capacity|charge|opening_hours|addr:street|addr:housenumber|highway|zone|amenity)$|^parking:/;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

type Elemento = { id: string; lat: number; lng: number; tags: Record<string, string> };

function resposta(corpo: unknown, status = 200) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

const indice = (valor: number) => Math.floor(valor / TAMANHO_QUADRO);
const nomeDoQuadro = (i: number, j: number) => i + "_" + j;

function chaveValida(chave: string) {
  if (!chave) return false;
  if (chave === Deno.env.get("SUPABASE_ANON_KEY")) return true;
  try {
    const corpo = JSON.parse(atob(chave.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    const ref = new URL(Deno.env.get("SUPABASE_URL")!).hostname.split(".")[0];
    return corpo.role === "anon" && corpo.ref === ref;
  } catch {
    return false;
  }
}

// Confere e limpa um elemento enviado pelo navegador
function limpar(el: any, quadro: string): Elemento | null {
  if (!el || typeof el.id !== "string" || !/^(node|way|relation)-\d+$/.test(el.id)) return null;
  const lat = Number(el.lat), lng = Number(el.lng);
  if (!isFinite(lat) || !isFinite(lng)) return null;
  if (nomeDoQuadro(indice(lat), indice(lng)) !== quadro) return null; // fora do quadro
  const tags: Record<string, string> = {};
  for (const [k, v] of Object.entries(el.tags || {})) {
    if (ETIQUETAS_UTEIS.test(k) && typeof v === "string" && v.length <= 200) tags[k] = v;
  }
  if (tags.amenity !== "parking" && !tags.highway) return null;
  return { id: el.id, lat, lng, tags };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });

  const url = new URL(req.url);
  const chave = req.headers.get("apikey") || url.searchParams.get("apikey") ||
    (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!chaveValida(chave)) return resposta({ erro: "Chave inválida" }, 401);

  const banco = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const desde = new Date(Date.now() - VALIDADE_DIAS * 86400000).toISOString();

  // ---------- GUARDAR (POST) ----------
  if (req.method === "POST") {
    let corpo: any;
    try { corpo = await req.json(); } catch { return resposta({ erro: "JSON inválido" }, 400); }
    const recebidos = Object.entries(corpo?.quadros || {})
      .filter(([q]) => /^-?\d+_-?\d+$/.test(q))
      .slice(0, MAX_QUADROS);
    if (recebidos.length === 0) return resposta({ guardados: 0 });

    // Não sobrescreve quadros que já estão guardados e válidos
    const { data: jaTem } = await banco.from("cache_osm").select("quadro")
      .in("quadro", recebidos.map(([q]) => q)).gte("atualizado_em", desde);
    const existentes = new Set((jaTem || []).map((l) => l.quadro));

    const linhas = recebidos
      .filter(([q]) => !existentes.has(q))
      .map(([quadro, lista]) => ({
        quadro,
        elementos: (Array.isArray(lista) ? lista : [])
          .slice(0, MAX_ELEMENTOS_POR_QUADRO)
          .map((el) => limpar(el, quadro))
          .filter(Boolean),
        atualizado_em: new Date().toISOString(),
      }));

    if (linhas.length > 0) {
      const { error } = await banco.from("cache_osm").upsert(linhas);
      if (error) return resposta({ erro: error.message }, 500);
    }
    return resposta({ guardados: linhas.length });
  }

  // ---------- CONSULTAR (GET) ----------
  const lat = Number(url.searchParams.get("lat"));
  const lng = Number(url.searchParams.get("lng"));
  const raio = Math.min(RAIO_MAXIMO, Math.max(50, Number(url.searchParams.get("raio")) || 500));
  if (!isFinite(lat) || !isFinite(lng) || lat < -34 || lat > 5.5 || lng < -74.5 || lng > -32) {
    return resposta({ erro: "Coordenadas fora do Brasil" }, 400);
  }

  const dLat = raio / 111320;
  const dLng = raio / (111320 * Math.cos(lat * Math.PI / 180));
  const quadros: string[] = [];
  for (let i = indice(lat - dLat); i <= indice(lat + dLat); i++) {
    for (let j = indice(lng - dLng); j <= indice(lng + dLng); j++) quadros.push(nomeDoQuadro(i, j));
  }
  if (quadros.length > MAX_QUADROS) return resposta({ erro: "Área grande demais" }, 400);

  const { data, error } = await banco.from("cache_osm").select("quadro, elementos")
    .in("quadro", quadros).gte("atualizado_em", desde);
  if (error) return resposta({ erro: error.message }, 500);

  const elementos: Elemento[] = [];
  const prontos = new Set<string>();
  for (const linha of data || []) {
    prontos.add(linha.quadro);
    elementos.push(...(linha.elementos as Elemento[]));
  }

  return resposta({
    elementos,
    quadros,
    faltando: quadros.filter((q) => !prontos.has(q)),
    tamanhoQuadro: TAMANHO_QUADRO,
  });
});
