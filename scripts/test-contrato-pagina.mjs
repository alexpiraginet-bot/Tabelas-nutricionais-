// O que o cliente LÊ na página de assinatura. O teste da API confere o snapshot;
// este confere o documento, que é o que a pessoa assina.
//
// Nasceu de um defeito real: contrato de balcão, com promotora e às 11h, saía na
// página como "Carrinho Bentô", "sem atendente no local", R$ 27 e sem horário.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import { detalheDoServico } from "../lib/contrato-detalhe.js";
import { dadosDoContrato } from "../src/contrato-dados.js";

const raiz = process.cwd();
const pasta = mkdtempSync(join(raiz, "node_modules/.contrato-"));
let falhas = 0;
const teste = (nome, fn) => { try { fn(); console.log("PASS · " + nome); } catch (e) { falhas++; console.log("FALHA · " + nome + "\n" + e.message); } };

try {
  writeFileSync(join(pasta, "e.jsx"), `import {renderToStaticMarkup as r} from "react-dom/server";
    import C from "${join(raiz, "src/ContratoPage.jsx")}";
    export default (data)=>r(<C somenteLeitura data={data} assinaturas={{}}/>);`);
  await build({ entryPoints: [join(pasta, "e.jsx")], outfile: join(pasta, "e.mjs"), bundle: true, platform: "node",
    format: "esm", jsx: "automatic", packages: "external", logLevel: "error" });
  const { default: html } = await import(pathToFileURL(join(pasta, "e.mjs")).href);
  const ler = (snapshot) => html(dadosDoContrato(snapshot)).replace(/<style>[\s\S]*?<\/style>/g, "")
    .replace(/<input[^>]*value="([^"]*)"[^>]*>/g, "$1").replace(/<[^>]+>/g, "").replace(/\u00a0/g, " ").replace(/\s+/g, " ");
  const clausulas = (t, de, ate) => t.slice(t.indexOf("CLÁUSULA " + de), t.indexOf("CLÁUSULA " + ate));

  const base = { nome: "Cliente Teste", doc: "", email: "", zap: "", empresa: "", data: "30/01/2027",
    desconto: 0, descMotivo: "", observacoes: "", pagamento: "", clausulas: [] };
  const novo = (body) => {
    const detalhe = detalheDoServico(body, { convidados: body.convidados, subtotal: body.subtotal });
    return { ...base, versao: 2, ...body.campos, convidados: body.convidados, subtotal: body.subtotal, ...(detalhe ? { detalhe } : {}) };
  };

  // Contrato já emitido: o texto NÃO muda, nem para corrigir. Foi o que a pessoa leu.
  teste("contrato versão 1 continua com o mesmo texto de antes", () => {
    const t = ler({ ...base, versao: 1, horario: "11:00", local: "Vila Velha", convidados: 70, subtotal: 1974, desconto: 139,
      descMotivo: "Desconto", saboresEscolha: "Gelatos: Pistache" });
    assert.equal(clausulas(t, "1ª", "4ª"), "CLÁUSULA 1ª — OBJETOPrestação de serviço de gelateria para evento, no formato Carrinho Bentô (itens pré-envasados e selados), incluindo estrutura, produtos e equipe, a realizar-se em 30/01/2027, no endereço Vila Velha, para aproximadamente 70 convidados.CLÁUSULA 2ª — DETALHAMENTO DO SERVIÇOProdutos: , com até sabores (). Sabores escolhidos: Gelatos: Pistache. Equipe: sem atendente no local — os produtos são entregues pré-envasados e selados. Duração do serviço: [definir horário de início e término].CLÁUSULA 3ª — VALORESServiço de gelateria — Carrinho Bentô (R$ 27 × 70 convidados)Logística (deslocamento)a confirmarSubtotalR$ 1.974Desconto− R$ 139TOTALR$ 1.835Para preços negociados, ajuste o desconto (em R$) — o total recalcula sozinho. Deixe em 0 se não houver. Some o valor à descrição se preferir percentual.");
    assert.match(t, /mínima de \[2 horas\] para montagem; disponibilizar ponto de energia elétrica \[220V\] próximo/);
  });

  teste("pagamento combinado não oferece os 7%, e contrato quitado não pede Pix", () => {
    const daqui90 = new Date(Date.now() + 90 * 864e5).toLocaleDateString("pt-BR");
    const com = (pagamento) => ler(novo({ formato: "Balcão Bentô", convidados: 60, subtotal: 1620, campos: { data: daqui90, pagamento } }));
    assert.match(com(""), /Copiar Pix integral/);
    assert.match(com("Metade agora, metade depois."), /Copiar chave Pix/);
    assert.doesNotMatch(com("Metade agora, metade depois."), /7%/);
    // A frase é a do contrato real: quem quer a página sem Pix escreve assim.
    assert.doesNotMatch(com("Valor total de R$ 1.620,00 já pago. O valor do contrato está quitado: não há entrada, sinal nem saldo a pagar."), /Copiar|7%|DADOS PARA PAGAMENTO/);
    assert.doesNotMatch(com("O contrato está quitado: não há saldo a pagar."), /Copiar|DADOS PARA PAGAMENTO/);
    for (const devido of ["50% na assinatura; saldo quitado até 7 dias antes do evento.", "O contrato ainda não está quitado.", "Será considerado quitado após o Pix do saldo."])
      assert.match(com(devido), /DADOS PARA PAGAMENTO[\s\S]*Copiar chave Pix/, devido);
  });

  teste("equipe padrão acompanha o nº de convidados, e a informada vale mais", () => {
    const eq = (formato, convidados, promotoras) => detalheDoServico({ formato, promotoras }, { convidados, subtotal: 1 }).promotoras;
    assert.equal(eq("carrinho", 350), 2);
    assert.equal(eq("carrinho", 60), 1);
    assert.equal(eq("balcao", 70), 1);
    assert.equal(eq("caixa", 40), 0);
    assert.equal(eq("carrinho", 350, 1), 1);
  });

  teste("personalização sem preço aparece como a combinar, nunca como contratada", () => {
    const pers = ["Potinhos ou rótulos personalizados", "Outra personalização"];
    const t = ler(novo({ formato: "Balcão Bentô", tipo: "Gelatos", preco: 27, potinhos: 84, pers, convidados: 70, subtotal: 1974, campos: {} }));
    assert.match(t, /Personalização contratada: Potinhos ou rótulos personalizados\./);
    assert.match(t, /Outra personalizaçãoa combinar/);
  });

  teste("balcão com promotora: formato, horário, equipe, sabores e valores", () => {
    const t = ler(novo({ formato: "Balcão Bentô", tipo: "Gelatos", sabores: 3, rend: "~11 L de gelato · 150 ml/pessoa", promotoras: 1,
      preco: 27, potinhos: 84, logistica: null, logisticaTexto: "inclusa no valor", energia: "110V", pers: ["Potinhos ou rótulos personalizados"],
      convidados: 70, subtotal: 1974, campos: { horario: "11:00", local: "Vila Velha", saboresEscolha: "Gelatos: Pistache", desconto: 139, descMotivo: "Desconto", pagamento: "Valor já pago." } }));
    assert.match(t, /no formato Balcão Bentô \(1 promotora · gelato servido na hora ou em potinhos\), incluindo/);
    assert.match(t, /com início previsto às 11:00/);
    assert.match(t, /Produtos: Gelatos, com até 3 sabores \(~11 L de gelato/);
    assert.match(t, /Equipe: 1 promotora uniformizada e treinada\. Personalização contratada: Potinhos/);
    assert.match(t, /Balcão Bentô \(R\$ 27 × 70 convidados\)R\$ 1\.890/);
    assert.match(t, /Logística \(deslocamento\)inclusa no valor/);
    assert.match(t, /TOTALR\$ 1\.835/);
    assert.match(t, /energia elétrica 110V próximo/);
    assert.match(t, /com antecedência suficiente para montagem/);
    assert.doesNotMatch(t, /2 horas|ajuste o desconto/);
    assert.doesNotMatch(t, /Carrinho|sem atendente|undefined|NaN|\[|Avisar equipe|Controle Indústria|Uso interno/);
    assert.doesNotMatch(t, /Entrada \(sinal/);
  });

  teste("preço negociado: R$ 22 × 60 = R$ 1.320", () => {
    const t = ler(novo({ formato: "carrinho", preco: "22", tipo: "Sorvete", convidados: 60, subtotal: 1320,
      campos: { horario: "a confirmar", local: "Casa", saboresEscolha: "a confirmar" } }));
    assert.match(t, /Carrinho Bentô \(R\$ 22 × 60 convidados\)R\$ 1\.320/);
    assert.match(t, /Produtos: Sorvete\. Sabores escolhidos: a confirmar\. Equipe: 1 promotora/);
    assert.doesNotMatch(t, /R\$ 27|sem atendente|undefined|NaN|\[/);
  });

  teste("preço que não fecha com o total não é afirmado", () => {
    const t = ler(novo({ formato: "carrinho", convidados: 100, subtotal: 2500, campos: { local: "Casa" } }));
    assert.match(t, /Serviço de gelateria — Carrinho BentôR\$ 2\.500/);
    assert.doesNotMatch(t, /R\$ 27|undefined|NaN/);
  });

  teste("sem formato informado, o contrato não inventa estrutura nem equipe", () => {
    const t = ler(novo({ convidados: 60, subtotal: 1320, campos: { local: "Casa" } }));
    assert.match(t, /para evento, incluindo estrutura/);
    assert.doesNotMatch(t, /Carrinho|Equipe:|sem atendente|R\$ 27|undefined|NaN|\[/);
  });

  teste("caixa térmica segue sem atendente", () => {
    const t = ler(novo({ formato: "caixa", tipo: "Picolés", convidados: 40, subtotal: 1080, campos: { local: "Casa" } }));
    assert.match(t, /no formato Caixa térmica .*sem atendente no local/);
    assert.match(t, /~80 picolés/);
  });

  // Ajuste e reemissão remontam o snapshot a partir do anterior.
  teste("remontar o detalhe a partir do snapshot dá o mesmo detalhe", () => {
    const d = detalheDoServico({ formato: "balcao", tipo: "Gelatos", preco: 22, convidados: 60, pers: ["x"] }, { convidados: 60, subtotal: 1320 });
    assert.deepEqual(detalheDoServico({ ...d, formato: d.formatoNome }, { convidados: 60, subtotal: 1320 }), d);
  });
} finally { rmSync(pasta, { recursive: true, force: true }); }

if (falhas) { console.log("\n" + falhas + " falha(s)"); process.exit(1); }
