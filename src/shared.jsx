import { useState, useEffect, useRef } from "react";
import { X } from "lucide-react";
import { track } from "@vercel/analytics";
import { MOOD_META } from "./data.js";
import { visualPicole } from "./novo/picoles.js";

export const tk = (name, fn) => {
  try { track(name); } catch {}
  try {
    const body = JSON.stringify({ n: name });
    if (navigator.sendBeacon) navigator.sendBeacon("/api/ev", body);
    else fetch("/api/ev", { method: "POST", body, keepalive: true });
  } catch {}
  if (typeof fn === "function") fn();
};

// Conquistas: modais disparam um evento global; o App escuta, persiste e mostra o toast.
export const award = (id) => { try { window.dispatchEvent(new CustomEvent("bento:achieve", { detail: id })); } catch { /* */ } };


// Pedido próprio: entrega da nossa equipe OU retirada em loja, pagamento no
// Pix. É o único canal de pedido do site — o iFood saiu.
// bentogelateria.com/pedir redireciona para cá (redirect no vercel.json), e é
// esse o link curto para bio, stories e QR.
export const PEDIR_URL = "https://totem.bentogelateria.com/pedir";

// FONTE ÚNICA das regras de entrega (raio, centro, grátis, quais lojas
// entregam) é o TOTEM — o site LÊ daqui e nunca escreve. Ligar/desligar é só
// no admin do totem. Enquanto este endpoint não responder, o site não afirma
// nada sobre entrega: melhor calar do que anunciar regra que pode ter mudado.
export const ENTREGA_ESTADO_URL = "https://totem.bentogelateria.com/api/delivery/estado";

// Distância em metros entre dois pontos (Haversine). Matemática pura — não é
// regra de negócio, então pode viver no site.
export function distanciaM(aLat, aLng, bLat, bLng) {
  const R = 6371000, r = Math.PI / 180;
  const dLat = (bLat - aLat) * r, dLng = (bLng - aLng) * r;
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Os mesmos tons da home nova (paleta.css e novo.css). Campo de cor é classe
// (n-cor is-pist…), não token: aqui ficam só papel, tinta, fio e alerta.
export const T = {
  bg:"#F1EADC",bgWarm:"#E9E0CE",surface:"#FBF7EE",
  ink:"#232619",inkSoft:"#5E6353",
  pistache:"#7C8C66",pistacheDark:"#3E5032",realce:"#E6EACB",
  border:"#DDD2BC",borderSoft:"#E6DCC9",accent:"#C49E62",accentInk:"#7A5E1E",
  // Alerta (conflito de alergia, erro): um só tom em todo o site.
  alerta:"#8A3B12",alertaBg:"#FBF1EA",alertaBorda:"#E7C9B5",
};

// Lojas físicas — FONTE ÚNICA: Home ("Venha nos visitar"), Delivery (loja mais
// próxima) e banner de horários leem daqui. Os dados mudaram de endereço: agora
// vivem em ./lojas.js, que NÃO tem JSX e por isso pode ser importado também por
// script Node — é assim que o painel admin recebe o horário sem ninguém copiar
// à mão (scripts/generate-painel-padroes.mjs). Aqui fica só o reexport, para
// que todo o resto do site siga importando LOJAS de shared.jsx como sempre.
export { LOJAS } from "./lojas.js";

// Portfólio institucional atual, gerado a partir do catálogo vigente.
export const DECK_URL = "/portfolio-bento.pdf";



export function BentoLogo({size=120}){
  return <img src="/bento-logo.webp" alt="Bentô Gelatos" width={size} height={size} fetchpriority="high" decoding="async" style={{display:"block",borderRadius:"50%"}}/>;
}


export function GelatoSVG({p,size=200,id}){
  const {base,mid,deep,swirl,hl}=p,u=`g-${id}`;
  return(<svg viewBox="0 0 220 220" width={size} height={size}><defs><radialGradient id={`${u}-c`} cx="40%" cy="30%" r="80%"><stop offset="0%" stopColor={hl}/><stop offset="35%" stopColor={base}/><stop offset="80%" stopColor={mid}/><stop offset="100%" stopColor={deep}/></radialGradient><linearGradient id={`${u}-p`} x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stopColor="#FFF"/><stop offset="50%" stopColor="#F8F4E8"/><stop offset="100%" stopColor="#D9D0B5"/></linearGradient><radialGradient id={`${u}-s`} cx="50%" cy="50%" r="50%"><stop offset="0%" stopColor="#1F2317" stopOpacity="0.3"/><stop offset="100%" stopColor="#1F2317" stopOpacity="0"/></radialGradient><radialGradient id={`${u}-g`} cx="35%" cy="20%" r="50%"><stop offset="0%" stopColor="#FFF" stopOpacity="0.5"/><stop offset="60%" stopColor="#FFF" stopOpacity="0"/></radialGradient><filter id={`${u}-b`}><feGaussianBlur stdDeviation="1.2"/></filter></defs><ellipse cx="110" cy="200" rx="78" ry="8" fill={`url(#${u}-s)`}/><path d="M 50 102 L 58 188 Q 60 198 70 198 L 150 198 Q 160 198 162 188 L 170 102 Z" fill={`url(#${u}-p)`} stroke="#B8AE8E" strokeWidth="0.8"/><g opacity="0.15" stroke="#8B7E5A" strokeWidth="0.4"><line x1="80" y1="110" x2="83" y2="195"/><line x1="110" y1="110" x2="110" y2="195"/><line x1="140" y1="110" x2="137" y2="195"/></g><ellipse cx="110" cy="102" rx="62" ry="10" fill="#FBF8EE" stroke="#B8AE8E" strokeWidth="0.8"/><path d="M 52 100 Q 58 72 78 70 Q 88 50 105 60 Q 118 42 132 58 Q 148 50 158 72 Q 168 80 168 98 Z" fill={`url(#${u}-c)`}/><path d="M 65 88 Q 85 70 110 75 Q 130 68 148 82" fill="none" stroke={hl} strokeWidth="3" strokeLinecap="round" opacity="0.65"/><path d="M 72 92 Q 92 82 112 92 Q 132 84 152 92" fill="none" stroke={swirl} strokeWidth="2.5" strokeLinecap="round" opacity="0.8" filter={`url(#${u}-b)`}/><circle cx="92" cy="84" r="2" fill={swirl} opacity="0.7"/><circle cx="128" cy="78" r="1.6" fill={swirl} opacity="0.6"/><path d="M 60 78 Q 80 58 110 64 Q 130 56 150 72" fill={`url(#${u}-g)`} opacity="0.65"/><rect x="80" y="148" width="60" height="32" rx="1" fill="#FBF8EE" stroke="#B8AE8E" strokeWidth="0.6"/><line x1="86" y1="158" x2="134" y2="158" stroke="#5C6B3A" strokeWidth="0.8" opacity="0.6"/><line x1="86" y1="164" x2="124" y2="164" stroke={T.inkSoft} strokeWidth="0.5" opacity="0.35"/></svg>);
}


export function PicoleSVG({p,size=200,id}){
  const {base,mid,deep,swirl,hl}=p,u=`p-${id}`;
  return(<svg viewBox="0 0 220 220" width={size} height={size}><defs><linearGradient id={`${u}-b`} x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor={hl} stopOpacity="0.85"/><stop offset="20%" stopColor={base}/><stop offset="70%" stopColor={mid}/><stop offset="100%" stopColor={deep}/></linearGradient><linearGradient id={`${u}-c`} x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stopColor={mid}/><stop offset="100%" stopColor={deep}/></linearGradient><linearGradient id={`${u}-st`} x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stopColor="#A87C4A"/><stop offset="50%" stopColor="#D9B074"/><stop offset="100%" stopColor="#8B6535"/></linearGradient><radialGradient id={`${u}-s`} cx="50%" cy="50%" r="50%"><stop offset="0%" stopColor="#1F2317" stopOpacity="0.3"/><stop offset="100%" stopColor="#1F2317" stopOpacity="0"/></radialGradient><radialGradient id={`${u}-g`} cx="30%" cy="25%" r="55%"><stop offset="0%" stopColor="#FFF" stopOpacity="0.42"/><stop offset="60%" stopColor="#FFF" stopOpacity="0"/></radialGradient></defs><ellipse cx="110" cy="208" rx="55" ry="6" fill={`url(#${u}-s)`}/><rect x="102" y="160" width="16" height="46" rx="3" fill={`url(#${u}-st)`} stroke="#5E3F1A" strokeWidth="0.6"/><line x1="106" y1="170" x2="106" y2="200" stroke="#7A5028" strokeWidth="0.4" opacity="0.6"/><path d="M 60 38 Q 60 26 72 26 L 148 26 Q 160 26 160 38 L 160 158 Q 160 168 150 168 L 70 168 Q 60 168 60 158 Z" fill={`url(#${u}-b)`} stroke={deep} strokeWidth="0.8"/><path d="M 60 38 Q 60 26 72 26 L 148 26 Q 160 26 160 38 L 160 60 Q 152 70 144 60 Q 134 76 124 62 Q 110 76 100 60 Q 88 76 78 60 Q 68 70 60 60 Z" fill={`url(#${u}-c)`}/><ellipse cx="90" cy="40" rx="22" ry="6" fill={hl} opacity="0.38"/><ellipse cx="78" cy="92" rx="3.5" ry="2.5" fill={swirl} opacity="0.85"/><ellipse cx="135" cy="105" rx="3" ry="2" fill={swirl} opacity="0.8"/><ellipse cx="100" cy="125" rx="3.2" ry="2.2" fill={swirl} opacity="0.8"/><ellipse cx="120" cy="80" rx="2.5" ry="1.8" fill={hl} opacity="0.65"/><ellipse cx="85" cy="135" rx="2.8" ry="2" fill={swirl} opacity="0.7"/><path d="M 66 50 Q 64 100 70 158" fill="none" stroke="#FFF" strokeWidth="2.5" opacity="0.2"/><path d="M 60 38 Q 60 26 72 26 L 148 26 Q 160 26 160 38 L 160 158 Q 160 168 150 168 L 70 168 Q 60 168 60 158 Z" fill={`url(#${u}-g)`}/><circle cx="68" cy="115" r="0.9" fill="#FFF" opacity="0.55"/><circle cx="155" cy="130" r="0.8" fill="#FFF" opacity="0.5"/></svg>);
}


// Foto do sabor: o Bentôlé recortado (vai sobre a cor dele, visualPicole) ou a
// foto do gelato. A mesma escolha da home nova.
export const fotoSabor=(p)=>visualPicole(p.id)?.foto||(p.category==="gelato"?`/novo/sabores/${p.id}.jpg`:p.image||`/sabores/${p.id}.jpg`);

export function ProductArt({product,size}){
  // Se a foto faltar, cai para a arte SVG.
  const [err,setErr]=useState(false);
  const v=visualPicole(product.id);
  if(err) return product.category==="gelato"?<GelatoSVG p={product.palette} size={size} id={product.id}/>:<PicoleSVG p={product.palette} size={size} id={product.id}/>;
  return <img src={fotoSabor(product)} alt={product.name} loading="lazy" decoding="async" width={size} height={size} onError={()=>setErr(true)}
    style={{...(v?v.estilo:null),width:size,height:size,objectFit:v?"contain":"cover",padding:v?size*.07:0,boxSizing:"border-box",borderRadius:size*.24,background:v?"var(--vt-fundo)":T.bgWarm}}/>;
}


export function MoodChip({mood}){
  const m=MOOD_META[mood];if(!m)return null;
  return <span className="c-chip">{m.label}</span>;
}

export function Chip({children,tone="neutral"}){
  return <span className={`c-chip is-${tone}`}>{children}</span>;
}

export function MacroBar({label,value,max,color=T.pistacheDark}){
  const pct=Math.min(100,(value/max)*100);
  return(<div style={{marginBottom:10}}><div className="fb" style={{display:"flex",justifyContent:"space-between",marginBottom:4,fontSize:14}}><span style={{color:T.inkSoft}}>{label}</span><span style={{color:T.ink,fontWeight:600}}>{br(value)} g</span></div><div style={{height:5,background:T.borderSoft,borderRadius:99,overflow:"hidden"}}><div style={{height:"100%",width:`${pct}%`,background:color,borderRadius:99,transition:"width .6s cubic-bezier(.2,.8,.2,1)"}}/></div></div>);
}

/* Folha: a moldura de todo modal do site clássico. Topo em campo de cor (cor =
   classe de paleta.css), título em Fraunces e fechar de 44px; no celular sobe de
   baixo e ocupa a largura. Prende o Tab e recebe o foco ao abrir. Quem trava a
   rolagem e ouve o Esc continua sendo o useModal de cada modal. */
export function Folha({rotulo,titulo,apoio,cor="is-pist",largura=480,z=300,onClose,raizRef,children}){
  const propria=useRef(null), raiz=raizRef||propria;
  usePrendeFoco(raiz);
  useEffect(()=>{raiz.current?.focus({preventScroll:true});},[raiz]);
  return(
    <div className="c-fundo fade no-print" onClick={onClose} role="dialog" aria-modal="true" aria-label={rotulo||titulo} style={{zIndex:z}}>
      <div ref={raiz} tabIndex={-1} className="c-folha rise" onClick={e=>e.stopPropagation()} style={{maxWidth:largura}}>
        <div className={`c-topo n-cor ${cor}`}>
          <div>
            <h2 className="c-titulo">{titulo}</h2>
            {apoio&&<p className="c-apoio">{apoio}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="c-x"><X size={20} strokeWidth={1.8}/></button>
        </div>
        {children}
      </div>
    </div>
  );
}

// Botões flutuantes (horários, suporte, selo da Lex, avisos do Clube) por cima
// de um modal tapam conteúdo e botão — no celular, o "Suporte" cobria o
// contador de sabores do orçamento. Enquanto um modal que pede isso estiver
// aberto, eles somem (regra em index.css). Contador porque modal abre modal:
// sem ele, fechar o segundo traria os botões de volta por cima do primeiro.
let semFlutuantes = 0;
export function useSemFlutuantes() {
  useEffect(() => {
    const h = document.documentElement;
    semFlutuantes++; h.classList.add("sem-flutuantes");
    return () => { semFlutuantes = Math.max(0, semFlutuantes - 1); if (!semFlutuantes) h.classList.remove("sem-flutuantes"); };
  }, []);
}

// TRAVA DE ROLAGEM DOS MODAIS
//
// `document.body.style.overflow="hidden"` não trava nada aqui, e isso foi
// MEDIDO, não suposto: com o modal de eventos aberto, um window.scrollTo levou
// a página de 900 para 1800. O motivo é que quem rola neste site é o <html>, e
// a regra estava no <body> — travar o elemento errado não trava.
//
// No iPhone o mesmo defeito é pior: além de a página continuar rolando atrás do
// modal, ao fechar ela não volta para onde estava.
//
// Fixar o body no deslocamento atual segura nos dois casos, e o scrollTo do
// cleanup devolve a página exatamente onde o cliente parou.
//
// O contador existe porque modal pode abrir modal (GLP-1 → ficha do sabor). Sem
// ele, o segundo modal leria scrollY = 0 (o body já está fixo) e, ao fechar,
// jogaria a pessoa para o topo.
let travas = 0, yTravado = 0, estiloAnterior = null;
function travarRolagem(){
  if (travas++ === 0) {
    yTravado = window.scrollY || document.documentElement.scrollTop || 0;
    // No desktop a página tem barra de rolagem. Fixar o body faz a barra sumir e
    // o conteúdo alargar pela largura dela: tudo salta ~15px para a direita ao
    // abrir o modal e volta ao fechar. A compensação é um padding do mesmo
    // tamanho. No celular a barra é sobreposta, a diferença é 0 e nada muda.
    const barra = window.innerWidth - document.documentElement.clientWidth;
    const s = document.body.style;
    estiloAnterior = {position:s.position,top:s.top,left:s.left,right:s.right,width:s.width,overflow:s.overflow,paddingRight:s.paddingRight};
    s.position="fixed"; s.top=`-${yTravado}px`; s.left="0"; s.right="0"; s.width="100%"; s.overflow="hidden";
    if (barra > 0) s.paddingRight = `${barra}px`;
  }
}
function soltarRolagem(){
  if (--travas <= 0) {
    travas = 0;
    if (estiloAnterior) { Object.assign(document.body.style, estiloAnterior); estiloAnterior = null; }
    // 'instant' para a página não fazer uma viagem animada de volta se algum dia
    // alguém puser scroll-behavior:smooth no html.
    try { window.scrollTo({top:yTravado,left:0,behavior:"instant"}); }
    catch { window.scrollTo(0,yTravado); }
  }
}

// Pilha, porque modal abre modal (parceria → formulário): o Esc fecha só o de
// cima. Antes fechava todos de uma vez, e o formulário ia junto com a página.
const abertos=[];
export function useModal(onClose){
  const fechar=useRef(onClose);
  useEffect(()=>{fechar.current=onClose;});
  useEffect(()=>{
    const eu={};
    abertos.push(eu);
    const h=e=>{if(e.key==="Escape"&&abertos[abertos.length-1]===eu)fechar.current();};
    document.addEventListener("keydown",h);
    travarRolagem();
    return()=>{document.removeEventListener("keydown",h);abertos.splice(abertos.indexOf(eu),1);soltarRolagem();};
  },[]);
}

// Tab não sai do modal. aria-modal esconde o fundo do leitor de tela, mas não
// do teclado: medido, três Tabs levavam o foco do painel da IA para a página
// de trás. No último focável volta ao primeiro (Shift+Tab, o inverso); com o
// foco fora do modal (acabou de abrir), o Tab entra nele. Pilha, porque modal
// abre modal (IA → orçamento de evento): só o de cima prende.
const presos=[];
export function usePrendeFoco(ref){
  useEffect(()=>{
    presos.push(ref);
    const h=e=>{
      if(e.key!=="Tab"||presos[presos.length-1]!==ref||!ref.current)return;
      const raiz=ref.current;
      const focaveis=[...raiz.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])')]
        .filter(el=>el.getClientRects().length>0&&!el.closest("[aria-hidden=true]"));
      if(!focaveis.length){e.preventDefault();return;}
      // A raiz do modal recebe o foco ao abrir e não está em focaveis: conta
      // como "antes do primeiro" (Shift+Tab vai ao último, Tab ao primeiro).
      const ativo=document.activeElement, naRaiz=ativo===raiz, dentro=raiz.contains(ativo)&&!naRaiz;
      const primeiro=focaveis[0], ultimo=focaveis[focaveis.length-1];
      if(e.shiftKey){ if(!dentro||ativo===primeiro){e.preventDefault();ultimo.focus();} }
      else if(!dentro||ativo===ultimo){e.preventDefault();primeiro.focus();}
    };
    document.addEventListener("keydown",h);
    return()=>{document.removeEventListener("keydown",h);presos.splice(presos.lastIndexOf(ref),1);};
  },[ref]);
}

// Placeholder para fotos que falharem ao carregar (evita ícone de imagem quebrada)

export const IMG_FB="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 80'%3E%3Crect width='80' height='80' fill='%23EAE3CE'/%3E%3Ctext x='40' y='52' font-size='34' text-anchor='middle'%3E%F0%9F%8D%A8%3C/text%3E%3C/svg%3E";

export const onImgErr=e=>{if(!e.currentTarget.dataset.fb){e.currentTarget.dataset.fb="1";e.currentTarget.src=IMG_FB;}};

/* ========== QUIZ ========== */

export const VD={kcal:2000,carbs:300,addedSugars:50,protein:50,fat:65,satFat:20,fiber:25,sodium:2000};
// Arredondamento/formatação pt-BR (vírgula decimal); sódio < 5 mg = não significativo → "0"

// Alegação vem do cadastro em caixa alta ("FONTE DE PROTEÍNA"); na tela, como frase.
export const frase=t=>t?t.charAt(0)+t.slice(1).toLowerCase():"";
export const br=v=>Number.isInteger(v)?String(v):String(v).replace(".",",");
// Ordem da lista de ingredientes: decrescente de quantidade na receita
// (RDC 727/2022, art. 22 — obrigatória no rótulo). g e mL são tratados como
// equivalentes só para ordenar (densidades ≈ 1); empate mantém a ordem da receita.
// Qty não numérica (ex.: "a confirmar") NÃO vira zero: o ingrediente preserva a
// posição em que foi declarado na receita até a gramatura ser definida.

export function orderIngredients(ings){
  const grams=q=>{const g=parseFloat(String(q).replace(/\./g,""));return Number.isFinite(g)?g:null;}; // "2.500 mL" → 2500
  const all=ings.map((ing,i)=>({ing,i,g:grams(ing.qty)}));
  const sorted=all.filter(x=>x.g!==null).sort((a,b)=>b.g-a.g||a.i-b.i);
  let k=0;
  return all.map(x=>{
    const pin=all.find(y=>y.g===null&&y.i===x.i);
    return pin?pin.ing:sorted[k++].ing;
  });
}
