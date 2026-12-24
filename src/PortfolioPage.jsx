// Portfólio de produtos para parceiros. Página standalone (?portfolio=1), também imprimível em PDF.
// Nome, porção, proteína, calorias e alegação saem do cadastro (data.js), sabor por
// sabor: "sem adição de açúcares" não vale para a linha toda (o Dubai tem 0,1 g).
import { ArrowLeft, Download, Printer } from "lucide-react";
import { avisoValidacao, semTabela, TABELA_EM_REVISAO, sugarClaim, proteinClaim } from "./data.js";
import { PICOLES, POTES, POTES_CONDICAO, POTES_NOTA, MARCAS_NOTA } from "./portfolio.js";
import { br, frase, fotoSabor } from "./shared.jsx";
import { visualPicole } from "./novo/picoles.js";

const alegacoes=(p)=>[proteinClaim(p),sugarClaim(p)?.label].filter(Boolean).map(frase);

function Produto({p}){
  const v=visualPicole(p.id);
  return(
    <article className="c-cartao pf-sec">
      <div className={`c-cartao-foto${v?" is-picole":""}`} style={v?v.estilo:undefined}><img src={fotoSabor(p)} alt={p.name} loading="lazy"/></div>
      <div>
        <h3 className="c-cartao-nome">{p.name}</h3>
        {p.sub&&<p className="c-cartao-sub">{p.sub}</p>}
      </div>
      <p className="c-cartao-num">{semTabela(p)?<>{TABELA_EM_REVISAO}, porção de {p.portionLabel}</>:<><b>{br(p.nutrition.protein)} g</b> de proteína, <b>{br(p.nutrition.kcal)}</b> kcal por porção de {p.portionLabel}</>}</p>
      <div className="c-cartao-chips">{alegacoes(p).map(a=><span key={a} className="c-chip is-good">{a}</span>)}{p.estimated&&<span className="c-chip">{p.emValidacao?"Ficha em validação":"Valores estimados"}</span>}</div>
    </article>
  );
}

export default function PortfolioPage(){
  return(
    <div className="c-campos" style={{minHeight:"100dvh"}}>
      <style>{`@media print{.noprint{display:none!important}.pf-sec{break-inside:avoid}.c-faixa{padding:18px 0!important}body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}`}</style>
      <header className="c-faixa n-cor is-pist" style={{paddingTop:16}}>
        <div>
          <div className="noprint" style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,flexWrap:"wrap",marginBottom:"clamp(36px,6vw,80px)"}}>
            <a href="/" className="c-volta"><ArrowLeft size={17}/>Voltar ao site</a>
            <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
              <a href="/portfolio-bento.pdf" download className="c-btn c-btn-tinta"><Download size={17}/>Baixar PDF</a>
              <button onClick={()=>window.print()} className="c-btn c-btn-vazado"><Printer size={17}/>Imprimir</button>
            </div>
          </div>
          <h1 className="c-h1">Portfólio de produtos</h1>
          <p className="c-lead" style={{marginTop:24}}>Picolés Bentôlé e potes selados de 140 ml, com margem para o parceiro.</p>
        </div>
      </header>

      <section className="c-faixa n-cor is-papel">
        <div>
          <h2 className="c-h2">Picolés Bentôlé</h2>
          <p className="c-lead" style={{marginTop:18}}>Embalagem individual, em dois tamanhos: P e G. Os valores abaixo são do P.</p>
          <div className="c-grade" style={{marginTop:36}}>{PICOLES.map(p=><Produto key={p.id} p={p}/>)}</div>
          {[...new Set(PICOLES.map(avisoValidacao).filter(Boolean))].map(a=><p key={a} className="c-nota" style={{marginTop:32}}>{PICOLES.filter(p=>avisoValidacao(p)===a).map(p=>p.name).join(", ")}. {a}</p>)}
          {MARCAS_NOTA&&<p className="c-nota" style={{marginTop:10}}>{MARCAS_NOTA}</p>}
        </div>
      </section>

      <section className="c-faixa n-cor is-rosa">
        <div className="c-dupla">
          <div>
            <h2 className="c-h2">Potes selados de 140 ml</h2>
            <p className="c-lead" style={{marginTop:18}}>Gelato pronto para vitrine, para levar e para entrega.</p>
            <ul className="c-lista" style={{marginTop:28}}>
              {POTES.map(p=>(
                <li key={p.id} className="pf-sec" style={{padding:"16px 0",borderTop:"1px solid var(--vt-fio)"}}>
                  <h3 className="c-item">{p.nome}</h3>
                  <p>{p.texto}.</p>
                </li>
              ))}
            </ul>
            <p className="pf-sec" style={{margin:0,padding:"20px 0 0",borderTop:"1px solid var(--vt-fio)"}}><strong>{POTES_CONDICAO}.</strong> {POTES_NOTA}</p>
          </div>
          <img src="/portfolio/potes-140.jpg" alt="Potes selados de 140 ml" loading="lazy" className="c-foto"/>
        </div>
      </section>

      <section className="c-faixa n-cor is-verde pf-sec">
        <div>
          <h2 className="c-h2">Vamos ser parceiros?</h2>
          <p className="c-lead" style={{marginTop:18}}>Lojas de suplementos, academias, empórios, cafeterias e mercados. Fale com a gente para as condições de revenda.</p>
          <div className="c-botoes noprint">
            <a href="https://wa.me/5527999159995?text=Quero%20ser%20parceiro%20Bent%C3%B4" target="_blank" rel="noopener noreferrer" className="c-btn c-btn-tinta">Falar no WhatsApp</a>
            <a href="/?parceria" className="c-btn c-btn-vazado">Ver o programa de revenda</a>
          </div>
          <p style={{margin:"28px 0 0",fontSize:15,lineHeight:1.6,color:"var(--vt-suave)"}}>WhatsApp (27) 99915-9995, bentogelateria@gmail.com. Imagens meramente ilustrativas. © {new Date().getFullYear()} ABB Gelateria Ltda, Bentô Gelatos, Vitória-ES.</p>
        </div>
      </section>
    </div>
  );
}
