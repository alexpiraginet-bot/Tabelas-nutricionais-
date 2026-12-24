import { useState, useEffect, useMemo, useCallback, useRef, lazy, Suspense } from "react";
// Rolagem-cinema (motion.dev): valores presos ao scroll, sem re-render por
// frame. Três usos, todos sobre CONTEÚDO REAL — nada de enfeite solto:
//   · parallax DENTRO das artes fotográficas dos banners (profundidade
//     editorial: a foto viaja mais devagar que a moldura);
//   · o hero recua em profundidade quando o filme de fundo assume;
//   · o trilho do filme: os 6 capítulos do vídeo viram navegação real.
// Regra da casa: movimento comandado pela rolagem NUNCA desliga — Reduce
// Motion corta animação autônoma, não gesto do usuário (ver CLAUDE.md).
import { motion, useScroll, useTransform, useSpring, useMotionValueEvent } from "motion/react";
import { Bike, ArrowLeft, ChevronRight, Search, Leaf, Beaker, Filter, Heart, Scale, X, Sparkles, Target, Printer, Clock, ArrowUpRight } from "lucide-react";
import { PRODUCTS, SHAKES, AVISO_POLIOL, avisoValidacao, semTabela, TABELA_EM_REVISAO, MOOD_META, QUIZ, ALLERGENS, PODE_CONTER, lupaFrontal, proteinClaim, sugarClaim, fiberClaim, textoGluten, glutenAConfirmar, avisoMarcas } from "./data.js";
import { Analytics } from "@vercel/analytics/react";
import { track } from "@vercel/analytics";
import { tk, T, LOJAS, PEDIR_URL, ENTREGA_ESTADO_URL, distanciaM, DECK_URL, BentoLogo, GelatoSVG, PicoleSVG, ProductArt, MoodChip, Chip, MacroBar, useModal, onImgErr, fotoSabor, frase, IMG_FB, VD, br, orderIngredients } from "./shared.jsx";
import { janelaEntrega as janelaDe } from "./lojas.js";
import { diasVigentes, datasEspeciais } from "./lojas.js";
import WorldFundo from "./WorldFundo.jsx";
import { visualPicole, imagem as imagemPicole } from "./novo/picoles.js";
import "./classico.css";
import EntradaIA, { useIAAtiva } from "./ia/EntradaIA.jsx";
import { registrarFerramentasWebMCP } from "./ia/webmcp.js";
// Movimento cinematográfico de rolagem para os cards REAIS da home:
// entrada/saída 3D contínua presa ao scroll (nos dois sentidos). Escreve
// direto no DOM (sem re-render). Reduced-motion: estático.
function CardMotion({children,style}){
  const ref=useRef(null);
  useEffect(()=>{
    const el=ref.current;if(!el)return;
    let raf=0;
    const update=()=>{
      raf=0;
      const r=el.getBoundingClientRect();
      const vh=window.innerHeight;
      if(r.bottom<-140||r.top>vh+140)return;
      const pr=Math.min(1,Math.max(0,(vh-r.top)/(vh+r.height)));
      const c=(pr-0.5)*2;
      const e=Math.sign(c)*Math.pow(Math.abs(c),1.25);
      el.style.transform=`perspective(1000px) translateY(${(-e*110).toFixed(1)}px) rotateX(${(-e*10).toFixed(2)}deg) scale(${(1-Math.min(.1,Math.abs(e)*.1)).toFixed(3)})`;
      el.style.opacity=Math.min(1,Math.max(.15,1-Math.max(0,Math.abs(c)-0.38)*1.6)).toFixed(2);
    };
    const on=()=>{if(!raf)raf=requestAnimationFrame(update);};
    window.addEventListener("scroll",on,{passive:true});
    window.addEventListener("resize",on);
    update();
    return()=>{window.removeEventListener("scroll",on);window.removeEventListener("resize",on);if(raf)cancelAnimationFrame(raf);};
  },[]);
  return <div ref={ref} style={{...style,willChange:"transform,opacity",transformStyle:"preserve-3d"}}>{children}</div>;
}

/* ===== Modais e overlays: carregados sob demanda (code-split) ===== */
const QuizModal = lazy(() => import("./modals.jsx").then(m => ({ default: m.QuizModal })));
const CompareModal = lazy(() => import("./modals.jsx").then(m => ({ default: m.CompareModal })));
const FavoritesModal = lazy(() => import("./modals.jsx").then(m => ({ default: m.FavoritesModal })));
const ClubeBento = lazy(() => import("./modals.jsx").then(m => ({ default: m.ClubeBento })));
// O cardápio é o do pedido online, o mesmo da home nova (itens e preços do totem).
const CardapioOficial = lazy(() => Promise.all([import("./novo/Cardapio.jsx"), import("./novo/novo.css")]).then(([m]) => ({ default: m.default })));
const SejaParceiro = lazy(() => import("./modals.jsx").then(m => ({ default: m.SejaParceiro })));
const EventosModal = lazy(() => import("./modals.jsx").then(m => ({ default: m.EventosModal })));
const FaqModal = lazy(() => import("./modals.jsx").then(m => ({ default: m.FaqModal })));
const SejaBento = lazy(() => import("./modals.jsx").then(m => ({ default: m.SejaBento })));
const PoteBuilder = lazy(() => import("./modals.jsx").then(m => ({ default: m.PoteBuilder })));
const PitchDeck = lazy(() => import("./modals.jsx").then(m => ({ default: m.PitchDeck })));
const CulpaModal = lazy(() => import("./modals.jsx").then(m => ({ default: m.CulpaModal })));
const GLP1Modal = lazy(() => import("./modals.jsx").then(m => ({ default: m.GLP1Modal })));
// Bentô IA: o painel da conversa só carrega quando alguém abre.
const BentoIA = lazy(() => import("./ia/BentoIA.jsx"));

function GStyle(){return(<style>{`
.fade{animation:fade .35s ease both}
.rise{animation:rise .45s cubic-bezier(.2,.8,.2,1) both}
@keyframes fade{from{opacity:0}to{opacity:1}}
@keyframes rise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.hl{transition:transform .3s cubic-bezier(.2,.8,.2,1),box-shadow .3s,border-color .2s}
.hl:hover{transform:translateY(-3px);border-color:${T.accent};box-shadow:0 18px 44px -20px rgba(70,88,58,.30)}
.hd{height:1px;background:${T.border}}
.gn{position:relative}
.no-scrollbar::-webkit-scrollbar{display:none}.no-scrollbar{scrollbar-width:none;overscroll-behavior-x:contain}
/* A rolagem para em quem a recebeu. Sem isto, chegar ao fim de um modal faz o
   gesto continuar na página atrás dele (scroll chaining) — medido: os
   contêineres do site estavam todos em overscroll-behavior:auto. */
[role="dialog"],.rise{overscroll-behavior:contain}
/* superfície premium lisa (textura 'lab' removida no refresh visual) */
*::-webkit-scrollbar{width:5px}*::-webkit-scrollbar-thumb{background:${T.border};border-radius:99px}
button{cursor:pointer}
:focus{outline:none}
:focus-visible{outline:2px solid ${T.pistacheDark};outline-offset:2px}
.hdr{position:sticky;top:0;z-index:40}
/* vidro fosco estilo iOS — usado nos painéis que flutuam sobre o filme da home */
.glass{background:rgba(255,253,247,var(--vidro,.62));backdrop-filter:blur(22px) saturate(170%);-webkit-backdrop-filter:blur(22px) saturate(170%);border:1px solid rgba(255,255,255,.55)}
.shell{min-height:100dvh}
.cmp-first{position:sticky;left:0;background:${T.surface};z-index:1}
@media print{
  @page{margin:12mm}
  body{background:#fff!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .no-print{display:none!important}
  .print-only{display:flex!important}
  .gn::after{display:none!important}
  .print-grid{display:block!important}
  .print-grid > div{margin-bottom:14px;break-inside:avoid}
  .print-grid > div > div{break-inside:avoid}
  /* IN 75/2020: tabela nutricional impressa em preto sobre branco, sem cores */
  .nutri-print,.nutri-print *{background:#fff!important;color:#000!important;border-color:#000!important}
  *{box-shadow:none!important}
}
`}</style>);}

// Comportamento padrão de modal: fecha no Esc e trava o scroll do fundo (iOS inclusive)

function Header({onHome,compareCount,onOpenCompare,onQuiz,favorites,onOpenFavs}){
  return(
    <header className="hdr c-barra no-print">
      <div className="c-barra-dentro">
        <button onClick={onHome} aria-label="Bentô Gelatos: voltar ao site" className="c-marca">
          <BentoLogo size={44}/>
          <span className="c-marca-nome">Bentô Gelatos</span>
        </button>
        <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap",justifyContent:"flex-end"}}>
          {favorites.length>0&&<button onClick={onOpenFavs} aria-label={`Abrir meus ${favorites.length} favoritos`} className="c-btn c-btn-vazado"><Heart size={16} fill="currentColor"/>{favorites.length}</button>}
          {compareCount>0&&<button onClick={onOpenCompare} aria-label={`Comparar ${compareCount} sabores`} className="c-btn c-btn-vazado">Comparar <span className="c-conta">{compareCount}</span></button>}
          <button onClick={onQuiz} className="c-btn c-btn-tinta">Achar meu sabor</button>
        </div>
      </div>
    </header>
  );
}


/* ========== HOME (LAUNCHER) ========== */

/* Dimensões reais das artes (px) — reservam o espaço do banner e zeram o CLS
   sem cortar a imagem (a proporção é a da própria arte). */
const BANNER_DIMS={
  "/banners/studio.webp":[1600,686],"/banners/bytes.webp":[1600,686],"/banners/tabelas.webp":[1600,533],
  "/banners/cardapio.webp":[1600,686],"/banners/eventos.webp":[1600,686],
  "/banners/parceiro.webp":[1600,533],"/banners/conheca.webp":[1600,533],"/banners/carreira.webp":[1600,533],
  "/banners/tab-gelatos.webp":[1600,533],"/banners/tab-bentole.webp":[1600,533],"/banners/tab-shakes.webp":[1600,533],
  "/banners/tab-pote.webp":[1600,533],"/banners/tab-quiz.webp":[1600,533],"/banners/tab-culpa.webp":[1600,533],
  "/banners/tab-glp1.webp":[1600,533],"/banners/tab-proteina.webp":[1600,533],
};

/* Banner grande — família visual única: superfície creme, borda fina bege,
   foto real à esquerda (40%) + informação à direita (60%), selo dourado fosco
   e seta discreta. Sem gradientes/bordas coloridas: "luxo silencioso". */
function PhotoBanner({as="button",href,target,onClick,img,imgPos,selo,title,sub,delay,full,alt,priority,gap}){
  // Parallax editorial DENTRO da moldura: enquanto o card cruza a tela, a
  // fotografia viaja um pouco mais devagar — o olho lê profundidade, como em
  // editorial impresso. O movimento vem da arte real, não de enfeite por cima.
  const parRef=useRef(null);
  const{scrollYProgress}=useScroll({target:parRef,offset:["start end","end start"]});
  // Translucidez iOS sutil: o card deixa o filme de fundo "respirar" pelas
  // bordas e pela arte (92%) sem lavar as artes oficiais dos banners.
  // "gap" maior na home abre o vão entre cards para o filme 3D aparecer na rolagem.
  // A borda do card era creme (rgba(228,220,201,.78)) e cada arte ainda trazia a
  // sua própria moldura creme por dentro — davam duas molduras claras em volta da
  // foto. No card de arte cheia, a borda passa a ser o mesmo filete dourado das
  // artes: uma linha só, contínua, com a imagem chegando até ela.
  const common={width:"100%",display:"flex",alignItems:"stretch",textAlign:"left",background:"rgba(255,253,247,.72)",border:`1px solid ${full?"rgba(201,162,74,.5)":"rgba(228,220,201,.78)"}`,borderRadius:18,overflow:"hidden",cursor:"pointer",marginTop:gap||14,boxShadow:"0 14px 34px -26px rgba(35,38,25,.55)",padding:0,minHeight:full?0:112,textDecoration:"none"};
  const d=BANNER_DIMS[img];
  // Modo "full": a própria arte já traz selo, título, subtítulo e seta — imagem cobre o card todo.
  // O scale come a moldura creme que cada arte traz desenhada e o
  // `overflow:hidden` do card apara o excesso.
  //
  // Por que 9% e não 6%: o corte é proporcional a CADA eixo. Com 6%, uma arte de
  // 1600×533 perdia 48 px na horizontal mas só 16 px na vertical — justo onde o
  // filete dourado está desenhado. Resultado: sobravam riscos dourados em cima e
  // embaixo enquanto os cantos e as laterais eram cortados, e a curva não
  // fechava. Com 9% são 72 px na horizontal e 24 px na vertical: o filete
  // desenhado some de vez, e quem faz a moldura é a borda do card — que curva
  // certo nos quatro cantos, porque é uma borda de CSS de verdade.
  //
  // O parallax pede folga a mais: 1.16 de escala deixa 8% de sobra vertical de
  // cada lado; transladando no máximo 3.2%, ainda restam os mesmos ~4.5% que o
  // 1.09 original tinha para esconder o filete desenhado. A conta fecha — a
  // moldura nunca aparece, em nenhum ponto do percurso.
  const parY=useTransform(scrollYProgress,[0,1],["-3.2%","3.2%"]);
  const parYCol=useTransform(scrollYProgress,[0,1],["-4%","4%"]);
  const inner=full?(
    <motion.img src={img} alt={alt||title||""} width={d&&d[0]} height={d&&d[1]} loading={priority?"eager":"lazy"} fetchpriority={priority?"high":undefined} decoding={priority?"auto":"async"} onError={onImgErr} style={{display:"block",width:"100%",height:"auto",scale:1.16,y:parY,willChange:"transform"}}/>
  ):(
    <>
      <div style={{flexBasis:"40%",maxWidth:"40%",flexShrink:0,alignSelf:"stretch",position:"relative",overflow:"hidden"}}>
        <motion.img src={img} alt="" aria-hidden="true" loading="lazy" onError={onImgErr}
          style={{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"cover",objectPosition:imgPos||"center",scale:1.14,y:parYCol,willChange:"transform"}}/>
      </div>
      <div style={{flex:1,minWidth:0,display:"flex",flexDirection:"column",justifyContent:"center",padding:"15px 8px 15px 18px"}}>
        {selo&&<span className="fm" style={{display:"inline-block",alignSelf:"flex-start",fontSize:13,color:T.accent,background:"transparent",border:`1px solid ${T.accent}`,borderRadius:999,padding:"3px 11px",marginBottom:8}}>{selo}</span>}
        <div className="fd" style={{fontSize:"clamp(18px,3vw,22px)",color:T.pistacheDark,lineHeight:1.08,letterSpacing:"-0.01em"}}>{title}</div>
        <div className="fb" style={{fontSize:14,color:T.inkSoft,marginTop:4,lineHeight:1.4}}>{sub}</div>
      </div>
      <span aria-hidden="true" style={{display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,alignSelf:"center",margin:"0 14px 0 4px",width:34,height:34,borderRadius:"50%",background:T.pistacheDark,color:T.surface}}><ChevronRight size={18} strokeWidth={2}/></span>
    </>
  );
  if(as==="a") return <a ref={parRef} href={href} target={target} rel="noopener" onClick={onClick} className="hl rise" style={{...common,animationDelay:delay}}>{inner}</a>;
  return <button ref={parRef} onClick={onClick} className="hl rise" style={{...common,animationDelay:delay}}>{inner}</button>;
}

/* ========== HERO EM PROFUNDIDADE ==========
   Ao rolar para dentro do filme, o painel de vidro do hero recua: sobe mais
   devagar que a página, encolhe de leve e cede o palco ao atelier 3D. Preso ao
   scroll nos dois sentidos — rolar de volta traz o hero de volta, quadro a
   quadro, como o próprio filme de fundo. */
function HeroRecede({children}){
  const ref=useRef(null);
  const{scrollYProgress}=useScroll({target:ref,offset:["start start","end start"]});
  const y=useTransform(scrollYProgress,[0,1],[0,72]);          // fica para trás: profundidade
  const scale=useTransform(scrollYProgress,[0,1],[1,.93]);
  // A mola aqui não é estética: ela força a opacidade pelo caminho JS. Sem ela,
  // o motion entrega a opacidade ao ScrollTimeline NATIVO, que reverte ao valor
  // base quando o alvo sai do range — enquanto o transform (JS) congela no
  // estado final. Dois canais, dois finais diferentes. A mola unifica o canal;
  // e é rabeira de gesto, não animação autônoma: parou a rolagem, ela assenta.
  const opacity=useSpring(useTransform(scrollYProgress,[0,.9],[1,.22]),{stiffness:300,damping:36});
  return <motion.div ref={ref} style={{width:"100%",y,scale,opacity,transformOrigin:"50% 100%",willChange:"transform,opacity"}}>{children}</motion.div>;
}

/* ========== TRILHO DO FILME ==========
   O fundo da home é um filme real de 6 capítulos comandado pela rolagem
   (WorldFundo mapeia o progresso da página linearmente sobre os 6 legs — a
   mesma conta de lá vale aqui, e é por isso que o trilho é VERDADEIRO, não um
   progresso decorativo). Este trilho dá corpo a isso: mostra em que capítulo o
   filme está e leva a qualquer um deles com um toque. Desktop apenas — no
   celular a coluna já é estreita demais para um trilho lateral. */
function FilmRail(){
  const[on,setOn]=useState(false);
  useEffect(()=>{
    const mq=window.matchMedia("(min-width: 1080px)");
    const f=()=>setOn(mq.matches);
    f();mq.addEventListener("change",f);
    return()=>mq.removeEventListener("change",f);
  },[]);
  const{scrollYProgress}=useScroll();
  // A mola suaviza o cursor do trilho sem soltá-lo do dedo: é rabeira de gesto,
  // não animação autônoma — parada a rolagem, ela assenta e silencia.
  const suave=useSpring(scrollYProgress,{stiffness:170,damping:30,mass:.4});
  const cursorTop=useTransform(suave,v=>`${(v*100).toFixed(2)}%`);
  const[leg,setLeg]=useState(0);
  useMotionValueEvent(scrollYProgress,"change",(v)=>{
    const l=Math.min(5,Math.floor(v*6));
    setLeg((p)=>p===l?p:l);
  });
  if(!on) return null;
  const vai=(i)=>{
    const max=Math.max(1,document.documentElement.scrollHeight-window.innerHeight);
    window.scrollTo({top:((i+0.5)/6)*max,behavior:"smooth"});
  };
  return(
    <div style={{position:"fixed",right:22,top:"50%",transform:"translateY(-50%)",zIndex:40,display:"flex",flexDirection:"column",alignItems:"center",gap:10}}>
      <span className="fm" style={{fontSize:13,color:T.inkSoft,writingMode:"vertical-rl"}}>filme do ateliê</span>
      <div style={{position:"relative",width:1,height:168,background:"rgba(58,69,40,.22)"}}>
        <motion.span aria-hidden="true" style={{position:"absolute",left:-2.5,top:cursorTop,width:6,height:6,marginTop:-3,borderRadius:"50%",background:T.accent,boxShadow:"0 0 0 3px rgba(201,162,74,.22)"}}/>
        {Array.from({length:6},(_,i)=>(
          <button key={i} onClick={()=>{tk("Home · Trilho do filme · Cap "+(i+1));vai(i);}}
            aria-label={`Ir ao capítulo ${i+1} do filme`}
            style={{position:"absolute",left:-13,top:`${((i+0.5)/6)*100}%`,width:27,height:16,marginTop:-8,padding:0,background:"transparent",border:"none",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}>
            <span style={{display:"block",width:leg===i?15:9,height:1,background:leg===i?T.pistacheDark:"rgba(58,69,40,.4)",transition:"width .3s cubic-bezier(.2,.8,.2,1), background .3s"}}/>
          </button>
        ))}
      </div>
      <span className="fm" style={{fontSize:13,color:T.pistacheDark}}>0{leg+1}<span style={{color:T.inkSoft}}>/06</span></span>
    </div>
  );
}

// ⭐ Banners da home em ordem dinâmica: o 1º card ("destaque") é escolhido no
// painel admin (Visão geral → Destaque da home) e servido por /api/destaque.
// Sem escolha salva, EVENTOS abre a home. O valor fica em localStorage para
// visitas seguintes renderizarem já na ordem certa (sem salto de layout).
const DESTAQUE_PADRAO="eventos";
/* ===== CONFIG EDITÁVEL DO SITE (painel → /api/site-config) =====
   Horários das lojas, banners, push e opacidades. O CÓDIGO é o padrão e a
   config só sobrescreve: campo ausente ou API fora do ar = site igual ao que
   está aqui. Impossível apagar a home editando errado.
   Não confundir com /api/delivery/estado: aquilo é regra de entrega e mora no
   totem; isto é conteúdo e aparência do site. */
// Opacidades do painel viram variáveis CSS no <html>: o véu do filme e a
// vinheta são lidos pelo WorldFundo, o vidro pela classe .glass.
function useVisual(cfg){
  useEffect(()=>{
    const v=(cfg&&cfg.visual)||null; if(!v) return;
    const r=document.documentElement.style;
    if(typeof v.vidro==="number")   r.setProperty("--vidro",String(v.vidro));
    if(typeof v.veu==="number")     r.setProperty("--veu",String(v.veu));
    if(typeof v.vinheta==="number") r.setProperty("--vinheta",String(v.vinheta));
  },[cfg]);
}

function useSiteConfig(){
  const[cfg,setCfg]=useState(null);
  useEffect(()=>{
    let vivo=true;
    fetch("/api/site-config",{cache:"no-store"})
      .then(r=>r.ok?r.json():null)
      .then(j=>{ if(vivo&&j&&typeof j==="object") setCfg(j); })
      .catch(()=>{});
    return()=>{vivo=false;};
  },[]);
  return cfg;
}
// O card da loja mostra "resumo" (texto agrupado), mas o painel edita "dias"
// (usado no aberta/fechada). Sem derivar um do outro, mudar o horário no painel
// não mudaria o texto na tela. Então: se veio "dias" do painel, o resumo é
// recalculado a partir dele, agrupando dias seguidos de mesmo horário.
const DIA_ROT=["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
const hhmm=(h)=>{const i=Math.floor(h),m=Math.round((h-i)*60);return String(i).padStart(2,"0")+(m?("h"+String(m).padStart(2,"0")):"h");};
function resumoDeDias(dias){
  const ordem=[1,2,3,4,5,6,0];                     // segunda → domingo
  const txt=(d)=>{const r=dias[d];return r?`${hhmm(r[0])}–${hhmm(r[1])}`:"fechado";};
  const out=[]; let i=0;
  while(i<ordem.length){
    let j=i; while(j+1<ordem.length&&txt(ordem[j+1])===txt(ordem[i])) j++;
    const rot=i===j?DIA_ROT[ordem[i]]:`${DIA_ROT[ordem[i]]} a ${DIA_ROT[ordem[j]]}`;
    out.push([rot,txt(ordem[i])]); i=j+1;
  }
  return out;
}

// Lojas com o horário do painel por cima do que está em shared.jsx
function lojasComConfig(cfg){
  const over=cfg&&cfg.lojas;
  // `dias` sai com a data de exceção da loja por cima (feriado): é o que o
  // "aberta agora" lê. O resumo é o da semana normal, com as datas especiais
  // que ainda não passaram na frente.
  return LOJAS.map(l=>{
    const o=over&&over[l.id];
    const dias=o&&o.dias?{...l.dias,...o.dias}:l.dias;
    const resumo=o?(o.resumo||(o.dias?resumoDeDias(dias):l.resumo)):l.resumo;
    return {...l,dias:diasVigentes(dias,l.excecoes),resumo:[...datasEspeciais(l.excecoes),...resumo]};
  });
}

const ORDEM_PADRAO=["eventos","studio","bytes","tabelas","cardapio","parceiro","conheca","carreira","creators"];
// ordem dos banners com o destaque do painel (compartilhado pelas duas homes)
function useDestaqueOrdem(){
  const[destaque,setDestaque]=useState(()=>{try{const v=localStorage.getItem("bento:destaque");return ORDEM_PADRAO.includes(v)?v:DESTAQUE_PADRAO}catch{return DESTAQUE_PADRAO}});
  useEffect(()=>{
    fetch("/api/destaque",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(j=>{
      if(j&&j.destaque&&ORDEM_PADRAO.includes(j.destaque)&&j.destaque!==destaque){
        try{localStorage.setItem("bento:destaque",j.destaque)}catch{/* */}
        setDestaque(j.destaque);
      }
    }).catch(()=>{});
  },[]); // roda 1× por visita; "destaque" inicial vem do localStorage de propósito
  return [destaque,...ORDEM_PADRAO.filter(id=>id!==destaque)];
}
// Aplica o que o painel definiu: ordem própria, cards ocultos e troca de arte.
function ordemComConfig(ordem,cfg){
  const b=(cfg&&cfg.banners)||{};
  let fila=Array.isArray(b.ordem)&&b.ordem.length?b.ordem.filter(id=>ordem.includes(id)):ordem;
  if(Array.isArray(b.ocultos)&&b.ocultos.length) fila=fila.filter(id=>!b.ocultos.includes(id));
  return fila.length?fila:ordem;   // nunca devolve home sem card nenhum
}
const arteDoBanner=(cfg,id,padrao)=>((cfg&&cfg.banners&&cfg.banners.imagens&&cfg.banners.imagens[id])||padrao);
/* Hora de Vitória e loja aberta agora — usados pela entrega e pelo balão de
   horários; ficam aqui em cima porque a área de entrega precisa deles. */
function nowSP(){
  try{
    const p=new Intl.DateTimeFormat("en-GB",{timeZone:"America/Sao_Paulo",weekday:"short",hour:"2-digit",minute:"2-digit",hour12:false}).formatToParts(new Date());
    const wd={Sun:0,Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6}[p.find(x=>x.type==="weekday").value];
    const h=+p.find(x=>x.type==="hour").value, m=+p.find(x=>x.type==="minute").value;
    return {wd, cur:h+m/60};
  }catch{ const d=new Date(); return {wd:d.getDay(), cur:d.getHours()+d.getMinutes()/60}; }
}

const abertaAgora=(dias,wd,cur)=>{ const r=dias[wd]; return !!(r&&cur>=r[0]&&cur<r[1]); };

/* ===== ESTADO DA ENTREGA — lido do totem, nunca decidido aqui =====
   O totem é a fonte única (raio, centro, entrega grátis, quais lojas entregam).
   O site só lê. Regra de ouro: sem resposta do endpoint, o site NÃO afirma nada
   sobre entrega — não anuncia grátis, não promete raio. O link de pedir continua
   valendo, porque quem responde o que está disponível é o próprio totem. Assim é
   impossível o site dizer "grátis" enquanto o pedido cobra. */
function useEntregaEstado(){
  const[cfg,setCfg]=useState(null);
  useEffect(()=>{
    let vivo=true;
    fetch(ENTREGA_ESTADO_URL,{cache:"no-store",mode:"cors"})
      .then(r=>r.ok?r.json():null)
      .then(j=>{ if(vivo&&j&&typeof j==="object") setCfg(j); })
      .catch(()=>{}); // totem fora do ar ou endpoint ainda não publicado: segue calado
    return()=>{vivo=false;};
  },[]);
  return cfg;
}
// Aceita mapa por id ou lista com id. O totem usa underscore nas chaves
// (praia_do_canto) e o site usa hífen no id da loja (praia-do-canto) — por isso
// a comparação normaliza os dois lados antes de casar.
const chaveLoja=(x)=>String(x||"").toLowerCase().replace(/[-_\s]+/g,"-");
function estadoDaLoja(cfg,id){
  if(!cfg) return null;
  const fonte=cfg.lojas||cfg.stores||cfg;
  const alvo=chaveLoja(id);
  if(Array.isArray(fonte)){
    const e=fonte.find(x=>x&&(chaveLoja(x.id)===alvo||chaveLoja(x.loja)===alvo));
    return e&&typeof e==="object"?e:null;
  }
  const k=Object.keys(fonte).find(k=>chaveLoja(k)===alvo);
  const e=k?fonte[k]:null;
  return e&&typeof e==="object"?e:null;
}
const temEntrega=(e)=>!!(e&&(e.entregaPropria??e.entrega??e.ativo));
// O totem manda o raio em QUILÔMETROS (raioKm); aceito metros também.
const raioDe=(e)=>{
  if(!e) return 0;
  const km=Number(e.raioKm??e.raio_km);
  if(Number.isFinite(km)&&km>0) return Math.round(km*1000);
  return Number(e.raioM??e.raio_m??e.raioMetros)||0;
};
/* Janela de entrega (janelaDe: 11h–20h, ou a que o totem mandar) vem de
   src/lojas.js, que a Bentô IA também usa antes de dizer que há entrega agora. */
// Hora de Vitória (America/Sao_Paulo) — não a do aparelho do cliente, que pode
// estar em qualquer fuso.
function horaVitoria(){
  try{
    const f=new Intl.DateTimeFormat("pt-BR",{timeZone:"America/Sao_Paulo",hour:"numeric",minute:"numeric",hour12:false});
    const p=Object.fromEntries(f.formatToParts(new Date()).map(x=>[x.type,x.value]));
    return Number(p.hour)+Number(p.minute)/60;
  }catch{ const d=new Date(); return d.getHours()+d.getMinutes()/60; }
}
/* Reavalia a janela com o tempo: sem isto, quem abriu a página às 19h58
   continuaria vendo entrega disponível às 20h01. 30s é folgado para um limite
   que muda de hora em hora e não pesa nada. */
function useMinuto(){
  const[,tique]=useState(0);
  useEffect(()=>{ const t=setInterval(()=>tique(n=>n+1),30000); return()=>clearInterval(t); },[]);
}
const noHorario=(e)=>{ const j=janelaDe(e), h=horaVitoria(); return h>=j.abre&&h<j.fecha; };
// Entrega disponível AGORA = a loja entrega E estamos dentro da janela.
const entregaAgora=(e)=>temEntrega(e)&&noHorario(e);
const faixaHorario=(e)=>{ const j=janelaDe(e); return `${String(j.abre).padStart(2,"0")}h às ${String(j.fecha).padStart(2,"0")}h`; };

const centroDe=(e)=>{
  const c=e&&(e.centro||e.center);
  return c&&Number.isFinite(Number(c.lat))&&Number.isFinite(Number(c.lng))?{lat:Number(c.lat),lng:Number(c.lng)}:null;
};

/* Confere se o endereço do cliente cai dentro da área da loja. A conta roda no
   próprio navegador — nenhuma localização sai do aparelho. Quem fica fora não
   perde a saída: recebe o iFood ali mesmo, papel que o marketplace passou a ter.
   Só aparece quando o totem informou raio e centro. */
function AreaEntrega({loja,estado}){
  useMinuto();
  // O iFood NÃO funciona quando a loja está fechada — então fora do horário de
  // funcionamento nem ele é oferecido como saída.
  const{wd,cur}=nowSP();
  const lojaAberta=abertaAgora(loja.dias,wd,cur);
  const[res,setRes]=useState(null);
  const[msg,setMsg]=useState("");
  const raio=raioDe(estado), centro=centroDe(estado);
  const conferir=()=>{
    if(!navigator.geolocation){setMsg("Seu navegador não permite localização — chame no WhatsApp que a gente confere.");return;}
    setMsg("Localizando…");setRes(null);
    navigator.geolocation.getCurrentPosition(pos=>{
      const{latitude:la,longitude:lo}=pos.coords;
      const d=distanciaM(centro.lat,centro.lng,la,lo);
      const dentro=d<=raio;
      setRes({dentro,km:(d/1000).toFixed(1).replace(".",",")});
      setMsg("");
      tk("Entrega · Conferiu área · "+(dentro?"dentro":"fora"));
    },()=>setMsg("Não consegui pegar sua localização — chame no WhatsApp que a gente confere."),{timeout:8000});
  };
  if(!temEntrega(estado)) return null;
  if(!raio||!centro) return null;   // dentro do horário, mas sem área definida
  const km=(raio/1000).toFixed(1).replace(".",",");
  return(
    <div style={{marginTop:12,padding:"12px 14px",background:T.bg,border:`1px solid ${T.border}`,borderRadius:12}}>
      <div className="fb" style={{fontSize:14,color:T.ink,lineHeight:1.5}}>
        <b>Nossa entrega chega a {km} km</b> a partir desta loja, das {faixaHorario(estado)}.
      </div>
      {/* Fora do horário a informação CONTINUA na tela — quem chega de
          madrugada precisa saber que existe entrega e qual é a área. Só ganha
          o aviso de que agora não é hora; o bloqueio do pedido é do totem. */}
      {/* Loja fechada manda em tudo: sem porta aberta não há entrega, retirada
          nem iFood — mesmo que a janela de entrega já tenha começado (domingo
          abre ao meio-dia e a janela abre às 11h). */}
      {(!lojaAberta||!noHorario(estado))&&(
        <div className="fb" style={{fontSize:13,color:T.inkSoft,marginTop:6,lineHeight:1.45}}>
          {lojaAberta
            ? <>Agora estamos fora do horário de entrega. Dá para retirar na loja{loja.ifood?" ou pedir pelo iFood":""}.</>
            : <>A loja está fechada agora. A entrega, o iFood e a retirada voltam no próximo horário de funcionamento.</>}
        </div>
      )}
      <button onClick={conferir} className="c-btn c-btn-vazado" style={{marginTop:12,minHeight:44,padding:"0 18px"}}>
        Entrega no meu endereço?
      </button>
      {msg&&<div className="fb" style={{fontSize:13,color:T.inkSoft,marginTop:8}}>{msg}</div>}
      {res&&(res.dentro?(
        <div role="status" style={{marginTop:8}}>
          <div className="fb" style={{fontSize:14,lineHeight:1.5,color:T.pistacheDark,fontWeight:700}}>
            Sim! Você está a {res.km} km da loja, dentro da nossa área de entrega.
          </div>
          {/* Confirmar a área e não ter para onde ir era um beco sem saída: quem
              descobre que é atendido precisa do caminho do pedido ali mesmo. Só
              aparece com a loja ABERTA e dentro da janela — porta fechada não
              entrega, mesmo que a janela de entrega já tenha começado. */}
          {lojaAberta&&noHorario(estado)&&
            <a href={PEDIR_URL} target="_blank" rel="noopener" onClick={()=>tk("Entrega · Dentro da área · Pedir · "+loja.nome)}
              className="c-btn c-btn-tinta" style={{marginTop:12,minHeight:44,padding:"0 18px"}}>
              Pedir com entrega
            </a>}
        </div>
      ):(
        <div role="status" style={{marginTop:8}}>
          <div className="fb" style={{fontSize:14,color:T.inkSoft,lineHeight:1.5}}>
            Você está a {res.km} km, fora da nossa entrega própria.{lojaAberta?" Dá para retirar na loja ou receber pelo iFood:":" A loja está fechada agora; volte no horário de funcionamento para retirar ou pedir pelo iFood."}
          </div>
          {lojaAberta&&loja.ifood&&<a href={loja.ifood} target="_blank" rel="noopener" onClick={()=>tk("Entrega · Fora de área · iFood · "+loja.nome)}
            className="c-btn c-btn-tinta" style={{marginTop:12,minHeight:44,padding:"0 18px"}}>
            Pedir pelo iFood
          </a>}
        </div>
      ))}
    </div>
  );
}

/* Selo de entrega grátis — aceso pelo admin do TOTEM, jamais por aqui. */
function FaixaEntregaGratis({cfg}){
  useMinuto();
  if(!cfg) return null;
  const fonte=cfg.lojas||cfg.stores||cfg;
  const lista=Array.isArray(fonte)?fonte:Object.values(fonte).filter(v=>v&&typeof v==="object");
  const gratis=lista.find(e=>temEntrega(e)&&(e.gratis??e.entregaGratis??e.free));
  if(!gratis) return null;
  const texto=String(gratis.texto||gratis.selo||"Entrega grátis").slice(0,60);
  return(
    <div className="rise fb" role="status" style={{width:"100%",display:"flex",alignItems:"center",justifyContent:"center",gap:9,
      background:T.pistacheDark,color:T.surface,borderRadius:999,padding:"13px 20px",marginTop:14,
      fontSize:14,fontWeight:600,textAlign:"center",animationDelay:"210ms"}}>
      <Bike size={18} aria-hidden="true" style={{flexShrink:0}}/>
      <span>{texto}</span>
    </div>
  );
}

function bannersDe({onTabelas,onPitch,onParceria,onDelivery,onEventos,onVagas}){
  return{
    studio:{img:"/banners/studio.webp",as:"a",href:"https://totem.bentogelateria.com/meu-studio",tkName:"Bentô Meu Studio · Abrir",
      alt:"Bentô Meu Studio — crie uma pequena edição personalizada de Bentôlés com sabor e rótulo comemorativo"},
    bytes:{img:"/banners/bytes.webp",as:"a",href:"/bytes/",target:"_blank",tkName:"Lançamento · BentôBytes",
      alt:"BentôBytes — sabores especiais em edição limitada: Pistache Perfeito, Chocolate Dubai e Opereta"},
    tabelas:{img:"/banners/tabelas.webp",action:onTabelas,tkName:"Tabelas Nutricionais",
      alt:"Tabelas nutricionais — gelatos, picolés, monte seu pote e quiz de sabores"},
    // Canal de pedido da casa: abre a escolha de loja e de lá segue para o
    // nosso /pedir (entrega pela nossa equipe ou retirada, pagamento no Pix).
    // O antigo banner "Delivery / Nos encontre" saiu junto com o iFood — os
    // endereços seguem na seção "Venha nos visitar", no fim da home.
    cardapio:{img:"/banners/cardapio.webp",action:onDelivery,tkName:"Entrega própria e retirada",
      alt:"Entrega própria e retirada em loja — peça no site e escolha como receber"},
    eventos:{img:"/banners/eventos.webp",action:onEventos,tkName:"Nos leve para seu evento",
      alt:"Nos leve para seu evento — de 20 a 500 convidados em caixa térmica, balcão ou carrinho completo, com potinhos personalizados e orçamento online na hora"},
    parceiro:{img:"/banners/parceiro.webp",action:onParceria,tkName:"Seja um parceiro",
      alt:"Seja um parceiro ou futuro franqueado — revenda e expanda a Bentô"},
    conheca:{img:"/banners/conheca.webp",action:onPitch,tkName:"Conheça a Bentô + FAQ",
      alt:"Conheça a Bentô e FAQ — nossa proposta, sabores, diferenciais e perguntas frequentes"},
    carreira:{img:"/banners/carreira.webp",action:onVagas,tkName:"Vagas · Estamos contratando",
      alt:"Trabalhe conosco — faça parte do time Bentô, veja vagas e cadastre-se"},
    // Comunidade Creator: a candidatura, a análise e o extrato moram no totem —
    // aqui é só a porta de entrada, como o Meu Studio.
    creators:{img:"/banners/creators.webp",as:"a",href:"https://totem.bentogelateria.com/creators/cadastro",target:"_blank",
      tkName:"Creators · Cadastro",
      alt:"Seja creator Bentô — candidate-se à comunidade de creators: crédito na loja, campanhas e extrato transparente"},
  };
}

/* HOME OFICIAL — o filme do atelier ao fundo + cards de vidro reais, agora
   com movimento cinematográfico de entrada/saída na rolagem (CardMotion). */
function Home({onTabelas,onPitch,onParceria,onDelivery,onEventos,onVagas,quiz,onQuizFicha,onQuizRefazer,onClube,clubeEarned,onIA}){
  const verCardapio=()=>window.open("https://totem.bentogelateria.com/pedir","_blank","noopener");
  const site=useSiteConfig();
  const ordem=ordemComConfig(useDestaqueOrdem(),site);
  const entregaEstado=useEntregaEstado();
  const BANNERS=bannersDe({onTabelas,onPitch,onParceria,onDelivery,onEventos,onVagas});
  return(
    <div className="fade">
      <FilmRail/>
      <section style={{minHeight:"calc(100svh - 64px)",maxWidth:760,margin:"0 auto",padding:"34px 20px 40px",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"flex-start",textAlign:"center"}}>
        {/* Hero premium — painel de vidro iOS flutuando sobre o filme do atelier.
            HeroRecede: ao rolar, o painel recua em profundidade e o filme assume. */}
        <HeroRecede>
        <div className="n-cor is-pist" style={{width:"100%",borderRadius:36,padding:"32px 20px 30px",display:"flex",flexDirection:"column",alignItems:"center"}}>
        <div className="rise"><BentoLogo size={84}/></div>
        <h1 className="c-h1 rise" style={{fontSize:"clamp(44px,8vw,76px)",marginTop:18,animationDelay:"50ms"}}>Gelato com propósito</h1>
        <p className="c-lead rise" style={{maxWidth:"34ch",margin:"16px auto 0",animationDelay:"100ms"}}>
          Gelato, picolé e shake com a tabela nutricional de cada sabor aberta.
        </p>
        <div className="rise" style={{display:"flex",gap:10,flexWrap:"wrap",justifyContent:"center",marginTop:24,animationDelay:"150ms"}}>
          <button onClick={()=>tk("Ver cardápio",verCardapio)} className="c-btn c-btn-tinta">Ver cardápio</button>
          <button onClick={()=>tk("Tabelas & sabores",onTabelas)} className="c-btn c-btn-vazado">Tabelas e sabores</button>
        </div>

        {/* Bentô IA — pergunta livre respondida com o cardápio e as tabelas oficiais */}
        {onIA&&<EntradaIA onAbrir={onIA}/>}

        {/* Clube Bentô — entrada do hub de missões/conquistas/recompensas */}
        <button onClick={()=>tk("Clube Bentô · Abrir",onClube)} className="c-btn c-btn-vazado rise" style={{marginTop:14,padding:"0 18px",whiteSpace:"nowrap",animationDelay:"180ms"}}>
          <span>Clube Bentô</span>
          <span style={{fontWeight:400}}>{clubeEarned>0?`${clubeEarned} de 5 conquistas`:"comece sua missão"}</span>
          <ChevronRight size={16}/>
        </button>

        {/* Resultado salvo do quiz — razão de retorno */}
        {quiz&&(
          <div className="rise" style={{display:"flex",alignItems:"center",gap:6,flexWrap:"wrap",justifyContent:"center",marginTop:14,background:T.surface,border:`1px solid ${T.border}`,borderRadius:999,padding:"7px 9px 7px 16px",animationDelay:"200ms"}}>
            <span className="fb" style={{fontSize:14,color:T.inkSoft}}>Seu sabor ideal: <strong style={{color:T.pistacheDark}}>{quiz.name}</strong></span>
            <button onClick={()=>tk("Home · Quiz salvo · Ver ficha",()=>onQuizFicha(quiz.id))} className="c-btn c-btn-tinta" style={{minHeight:44,padding:"0 18px"}}>Ver ficha</button>
            <button onClick={()=>tk("Home · Quiz salvo · Refazer",onQuizRefazer)} className="fm" style={{fontSize:13,background:"transparent",color:T.inkSoft,border:`1px solid ${T.border}`,borderRadius:999,padding:"7px 12px",cursor:"pointer"}}>Refazer</button>
          </div>
        )}
        </div>
        </HeroRecede>

        <FaixaEntregaGratis cfg={entregaEstado}/>

        <div style={{width:"100%",marginTop:26}}>
          {ordem.map((id,i)=>{
            const b=BANNERS[id];if(!b)return null;
            return <CardMotion key={id}><PhotoBanner full img={arteDoBanner(site,id,b.img)} alt={b.alt} delay={(60+i*45)+"ms"} priority={i===0} gap={i===0?0:52}
              {...(b.as==="a"?{as:"a",href:b.href,target:b.target,onClick:()=>tk(b.tkName)}:{onClick:()=>tk(b.tkName,b.action)})}/></CardMotion>;
          })}
        </div>

        <CardMotion style={{width:"100%"}}><VisitSection/></CardMotion>
        <CardMotion style={{width:"100%"}}><SejaBentoFinal/></CardMotion>
      </section>
    </div>
  );
}

/* ========== HOME OFICIAL — experiência-atelier (estilo oryzo) ==========
   Cenas cinematográficas (HeroStage/Anatomia/Prova de HomeAtelier.jsx) +
   TUDO que a home clássica tinha: CTAs, Clube, quiz salvo, banners na ordem
   do destaque do painel, Venha nos visitar e Seja Bentô. A clássica segue
   em /?classic. */
/* ========== CARD FINAL — REVENDA / FRANQUIA (funil /seja-bento) ==========
   Fecha a home com a chamada de conversão para quem quer revender ou abrir
   franquia: leva ao questionário adaptativo em /seja-bento (proposta sob
   medida). Selo dourado (sinal premium), ação em pistache (regra da marca:
   dourado é selo, nunca botão). */
function SejaBentoFinal(){
  return(
    <a href="/seja-bento" onClick={()=>tk("Home · Seja Bentô · Card final")} className="n-cor is-aperol rise"
      style={{display:"block",width:"100%",marginTop:20,textDecoration:"none",borderRadius:36,padding:"clamp(30px,5vw,48px) clamp(24px,5vw,44px)",textAlign:"left"}}>
      <h2 className="c-h2">Quer crescer com a Bentô?</h2>
      <p className="c-lead" style={{margin:"16px 0 24px"}}>
        Revenda no seu ponto ou abra uma franquia. Responda ao questionário e receba uma proposta para o seu perfil.
      </p>
      <span className="c-btn c-btn-tinta">Responder ao questionário</span>
    </a>
  );
}

/* ========== VENHA NOS VISITAR (lojas + mapa, fim da home) ========== */
// Fonte única: LOJAS (src/shared.jsx) — mesma usada pelo Delivery e pelo
// banner de horários. Endereços = os do JSON-LD de SEO do index.html.
function VisitSection(){
  const site=useSiteConfig();
  // Lê o estado da entrega direto do totem: a seção é usada fora da Home,
  // então não dá para depender de prop vinda de cima.
  const entregaEstado=useEntregaEstado();
  const lojas=lojasComConfig(site);
  const[cur,setCur]=useState(lojas[0].id);
  const l=lojas.find(x=>x.id===cur)||lojas[0];
  return(
    <div style={{width:"100%",marginTop:40}}>
      <h2 className="c-h2" style={{textAlign:"left"}}>Venha nos visitar</h2>
      <div className="c-filtros" role="group" aria-label="Escolher a loja" style={{margin:"20px 0 16px"}}>
        {lojas.map(v=>(
          <button key={v.id} onClick={()=>{setCur(v.id);tk("Visite · "+v.nome);}} className="c-filtro" aria-pressed={v.id===cur}>{v.nome}</button>
        ))}
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(290px,1fr))",gap:16,alignItems:"stretch"}}>
        {/* mapa — embed público do Google (sem chave), centrado no pino da loja */}
        <div style={{borderRadius:32,overflow:"hidden",minHeight:300}}>
          <iframe key={l.id} title={"Mapa da Bentô "+l.nome} loading="lazy" referrerPolicy="no-referrer-when-downgrade"
            src={`https://www.google.com/maps?q=${l.lat},${l.lng}&z=16&hl=pt-BR&output=embed`}
            style={{display:"block",width:"100%",height:"100%",minHeight:300,border:0}} allowFullScreen/>
        </div>
        <div className="c-bloco" style={{display:"flex",flexDirection:"column",gap:14,textAlign:"left"}}>
          <h3 style={{margin:0}}>{l.nome}</h3>
          <p style={{fontSize:16,lineHeight:1.5}}>{l.endereco||<>Bairro {l.bairro}. Toque em <b>Ver no mapa</b> para a rota.</>}</p>
          <div style={{display:"grid",gap:2}}>
            {l.resumo.map(([d,h])=>(
              <div key={d} style={{display:"flex",justifyContent:"space-between",gap:12,padding:"9px 0",borderTop:`1px solid ${T.borderSoft}`,fontSize:15}}>
                <span style={{color:T.inkSoft}}>{d}</span><span>{h}</span>
              </div>
            ))}
          </div>
          <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:"auto"}}>
            <a href={l.maps} target="_blank" rel="noopener" onClick={()=>tk("Visite · Google Maps")} className="c-btn c-btn-tinta">Ver no mapa</a>
            <a href={`https://www.google.com/maps/dir/?api=1&destination=${l.lat},${l.lng}`} target="_blank" rel="noopener" onClick={()=>tk("Visite · Rota")} className="c-btn c-btn-vazado">Como chegar</a>
            <a href={"https://wa.me/"+l.zap} target="_blank" rel="noopener" onClick={()=>tk("Visite · WhatsApp")} className="c-btn c-btn-vazado">WhatsApp {l.zapLabel}</a>
            {/* Pedir online vale sempre: quem responde o que está disponível é o
                próprio totem. O iFood só aparece aqui na loja que NÃO tem entrega
                nossa — para quem tem, ele surge apenas no resultado "fora da área"
                do verificador, que é o papel combinado para o marketplace. */}
            {!l.ponto&&<a href={PEDIR_URL} target="_blank" rel="noopener" onClick={()=>tk("Visite · Pedido próprio · "+l.nome)} className="c-btn c-btn-vazado">Pedir online</a>}
            {!temEntrega(estadoDaLoja(entregaEstado,l.id))&&l.ifood&&
              <a href={l.ifood} target="_blank" rel="noopener" onClick={()=>tk("Visite · iFood · "+l.nome)} className="c-btn c-btn-vazado">iFood</a>}
          </div>
          <AreaEntrega loja={l} estado={estadoDaLoja(entregaEstado,l.id)}/>
        </div>
      </div>
    </div>
  );
}

/* ========== TABELAS ==========
   Entrada das fichas: três linhas de produto em campo de cor e as ferramentas.
   As contagens saem do cadastro (o cartaz antigo dizia 18 gelatos; são 17). */
const N_GELATOS=PRODUCTS.filter(p=>p.category==="gelato").length;
const N_BENTOLES=PRODUCTS.filter(p=>p.category==="bentole"&&!/-g$/.test(p.id)).length;

function TabelasHub({onSelect,onShakes,onPote,onQuiz,onBack,onCulpa,onGLP1}){
  const usos=[
    {t:"Monte seu pote",d:"Dois sabores e a conta de calorias e proteína do pote.",cor:"is-ceu",go:onPote},
    {t:"Qual é o meu sabor?",d:"Três perguntas e uma sugestão.",cor:"is-ambar",go:onQuiz},
    {t:"Mais ricos em proteína",d:"Os gelatos com 9 g ou mais por porção.",cor:"is-verde",go:()=>onSelect("gelato","prot9")},
    {t:"Sem culpa-ômetro",d:"A sua porção contra a do sorvete comum.",cor:"is-aperol",go:onCulpa},
    {t:"Tá na caneta?",d:"Proteína em porção pequena, para quem usa GLP-1.",cor:"is-cacau",go:onGLP1},
  ];
  return(
    <section className="c-pagina fade">
      <button onClick={onBack} className="c-volta"><ArrowLeft size={17}/>Voltar ao site</button>
      <div className="c-cabeca">
        <h1 className="c-h1">Tabelas nutricionais</h1>
        <p className="c-lead">A ficha completa de cada sabor, por porção e por 100 g.</p>
      </div>
      <div className="c-linhas">
        <button className="c-linha c-linha-foto n-cor is-ambar" onClick={()=>tk("Gelatos",()=>onSelect("gelato"))}>
          <img src="/novo/sabores/pistache.jpg" alt="" width={800} height={800}/>
          <span className="c-h2">Gelatos</span>
          <p>{N_GELATOS} sabores, por porção de vitrine.</p>
        </button>
        <button className="c-linha c-linha-picoles n-cor is-rosa" onClick={()=>tk("Bentôlé",()=>onSelect("bentole"))}>
          {["pistache-cb","framboesa-duo","opereta"].map(id=><img key={id} src={imagemPicole(`${id}-cartao`)} alt="" width={310} height={750}/>)}
          <span className="c-h2">Bentôlé</span>
          <p>{N_BENTOLES} sabores, no mini e no grande.</p>
        </button>
        <button className="c-linha c-linha-copos n-cor is-pist" onClick={()=>tk("Shakes",onShakes)}>
          {["frutas-vermelhas","morango-maracuja"].map(id=><img key={id} src={`/novo/shakes/${id}.webp`} alt="" width={820} height={1400}/>)}
          <span className="c-h2">Shakes</span>
          <p>{SHAKES.length} receitas, com água, leite ou amêndoas.</p>
        </button>
      </div>
      <div className="c-usos">
        {usos.map(u=>(
          <button key={u.t} className={`c-uso n-cor ${u.cor}`} onClick={()=>tk(u.t,u.go)}>
            <ArrowUpRight size={24} strokeWidth={1.6}/>
            <div><strong>{u.t}</strong><span>{u.d}</span></div>
          </button>
        ))}
      </div>
    </section>
  );
}

/* ========== SHAKES (linha proteica · só tabela e ingredientes) ========== */

const COR_SHAKE={"shake-frutas-vermelhas":"is-rosa","shake-acai-banana":"is-ceu","shake-morango-maracuja":"is-ambar","shake-choco-power":"is-cacau"};
function ShakeCard({s}){
  return(
    <article className="c-bloco" style={{padding:0,overflow:"hidden",display:"flex",flexDirection:"column"}}>
      <div className={`n-cor ${COR_SHAKE[s.id]||"is-pist"}`} style={{padding:"26px 26px 24px"}}>
        <h2 className="c-h2" style={{fontSize:34}}>{s.name.replace(/^Shake /,"")}</h2>
        <p style={{marginTop:10,fontSize:16,lineHeight:1.5,color:"var(--vt-suave)"}}>{s.description}</p>
      </div>
      <div style={{padding:26,display:"grid",gap:26}}>
        <p style={{fontSize:16,lineHeight:1.5}}><b>{br(s.protein)} g de proteína</b> com água. {s.sub}. Preparo em {s.prep}.</p>
        <div>
          <h3>Ingredientes</h3>
          {s.ingredients.map((ing,i)=>(
            <div key={i} style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",gap:14,padding:"9px 0",borderTop:i?`1px solid ${T.borderSoft}`:"none",fontSize:15}}>
              <div style={{minWidth:0}}>{ing.name}{ing.note&&<div style={{fontSize:14,color:T.inkSoft,lineHeight:1.4,marginTop:2}}>{ing.note}</div>}</div>
              <div className="fm" style={{fontWeight:600,whiteSpace:"nowrap"}}>{ing.qty}</div>
            </div>
          ))}
        </div>
        <div>
          <h3>Tabela por porção</h3>
          <div style={{overflowX:"auto"}}>
            <table className="fm" style={{width:"100%",borderCollapse:"collapse",fontSize:14}}>
              <thead>
                <tr>
                  <th><span style={{position:"absolute",width:1,height:1,overflow:"hidden",clipPath:"inset(50%)"}}>Nutriente</span></th>
                  {s.nutrition.map((n,i)=><th key={i} style={{textAlign:"right",verticalAlign:"bottom",fontWeight:600,padding:"0 0 8px 8px",lineHeight:1.2}}>{n.liquid}</th>)}
                </tr>
              </thead>
              <tbody>
                {[["Energia","kcal","kcal"],["Carboidratos","carb","g"],["Proteínas","prot","g"],["Gorduras totais","fat","g"],["Gorduras saturadas","sat","g"],["Fibras","fiber","g"],["Sódio","na","mg"]].map(([label,key,unit])=>(
                  <tr key={key} style={{borderTop:`1px solid ${T.borderSoft}`}}>
                    <td style={{padding:"9px 6px 9px 0"}}>{label}</td>
                    {s.nutrition.map((n,i)=><td key={i} style={{textAlign:"right",fontWeight:key==="kcal"||key==="prot"?600:400,padding:"9px 0 9px 8px",whiteSpace:"nowrap"}}>{br(n[key])} {unit}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </article>
  );
}

function ShakesPage({onBack,onDelivery}){
  return(
    <section className="c-pagina fade">
      <button onClick={onBack} className="c-volta"><ArrowLeft size={17}/>Todas as tabelas</button>
      <div className="c-cabeca">
        <h1 className="c-h1">Shakes</h1>
        <p className="c-lead">Batidos na hora. Proteína e calorias mudam com o líquido que você escolher.</p>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,420px),1fr))",gap:20,alignItems:"start"}}>
        {SHAKES.map(s=><ShakeCard key={s.id} s={s}/>)}
      </div>
      {onDelivery&&<button onClick={()=>tk("Conversão · Pedido próprio · Shakes",onDelivery)} className="c-btn c-btn-tinta" style={{marginTop:28}}>Pedir um shake</button>}
      <p className="c-nota" style={{marginTop:28,maxWidth:820}}>Valores <strong>calculados</strong> a partir dos rótulos oficiais do whey utilizado (por 30 g) somados aos valores da tabela <strong>TACO</strong> (UNICAMP) e <strong>USDA</strong> dos demais ingredientes. São estimativas de cálculo por porção e podem variar conforme o lote, o ponto da fruta, a marca do líquido e o tipo de whey escolhido. O leite de amêndoas usado é o sem açúcar. Não substituem a análise laboratorial do produto final.</p>
    </section>
  );
}

/* ========== LISTA ========== */

const FILTROS=[{id:"all",l:"Todos"},{id:"prot9",l:"9 g de proteína ou mais"},{id:"kcal100",l:"Menos de 100 kcal"},{id:"nogluten",l:"Sem glúten"},{id:"nolactose",l:"Sem lactose"}];

function ProductList({category,filtroInicial="all",onBack,onSelectProduct,compareIds,onToggleCompare,onOpenCompare}){
  const [search,setSearch]=useState("");
  const [filter,setFilter]=useState(filtroInicial);
  const [moodF,setMoodF]=useState(null);
  const allMoods=useMemo(()=>[...new Set(PRODUCTS.filter(p=>p.category===category).flatMap(p=>p.moods))],[category]);
  const items=useMemo(()=>PRODUCTS.filter(p=>p.category===category).filter(p=>p.name.toLowerCase().includes(search.toLowerCase())).filter(p=>filter==="nogluten"?!p.flags.gluten:filter==="nolactose"?!p.flags.lactose:filter==="prot9"?!semTabela(p)&&p.nutrition.protein>=9:filter==="kcal100"?!semTabela(p)&&p.nutrition.kcal<100:true).filter(p=>moodF?p.moods.includes(moodF):true),[category,search,filter,moodF]);
  const meta=category==="gelato"?{title:"Gelatos",sub:"Os sabores da vitrine, com a ficha por porção."}:{title:"Bentôlé",sub:"Picolés em embalagem individual, com a ficha de cada um."};
  return(
    <section className="c-pagina fade">
      <button onClick={onBack} className="c-volta"><ArrowLeft size={17}/>Todas as tabelas</button>
      <div className="c-cabeca">
        <div className="c-lista-topo">
          <h1 className="c-h1">{meta.title}</h1>
          <label className="c-busca">
            <Search size={18} style={{color:T.inkSoft,flex:"none"}}/>
            <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar sabor" aria-label="Buscar sabor"/>
          </label>
        </div>
        <p className="c-lead">{meta.sub}</p>
        <div style={{display:"grid",gap:10}}>
          <div className="c-filtros" role="group" aria-label="Filtrar pela ficha">
            {FILTROS.map(f=><button key={f.id} onClick={()=>setFilter(f.id)} aria-pressed={filter===f.id} className="c-filtro">{f.l}</button>)}
          </div>
          <div className="c-filtros" role="group" aria-label="Filtrar pelo momento">
            <button onClick={()=>setMoodF(null)} aria-pressed={!moodF} className="c-filtro">Qualquer momento</button>
            {allMoods.map(m=>MOOD_META[m]&&<button key={m} onClick={()=>setMoodF(moodF===m?null:m)} aria-pressed={moodF===m} className="c-filtro">{MOOD_META[m].label}</button>)}
          </div>
        </div>
      </div>
      {compareIds.length>0&&(
        <div className="n-cor is-ceu" style={{borderRadius:28,padding:"14px 14px 14px 22px",marginBottom:28,display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:10}}>
          <span style={{fontSize:16}}>{compareIds.length} sabor{compareIds.length>1?"es":""} para comparar</span>
          <button onClick={onOpenCompare} className="c-btn c-btn-tinta">Comparar</button>
        </div>
      )}
      {items.length===0?(
        <div style={{padding:"40px 0"}}>
          <p className="c-lead">Nenhum sabor com esses filtros.</p>
          <button onClick={()=>{setSearch("");setFilter("all");setMoodF(null);}} className="c-btn c-btn-vazado" style={{marginTop:18}}>Limpar filtros</button>
        </div>
      ):(
        <div className="c-grade">
          {items.map(p=><ProductCard key={p.id} product={p} onClick={()=>onSelectProduct(p.id)} inCompare={compareIds.includes(p.id)} canCompare={compareIds.length<3} onToggleCompare={()=>onToggleCompare(p.id)}/>)}
        </div>
      )}
    </section>
  );
}


function ProductCard({product:p,onClick,inCompare,canCompare,onToggleCompare}){
  const v=visualPicole(p.id);
  return(
    <article className="c-cartao">
      <button onClick={onClick} className={`c-cartao-foto${v?" is-picole":""}`} style={v?v.estilo:undefined} aria-label={`Ver a ficha de ${p.name}`}>
        <img src={fotoSabor(p)} alt="" loading="lazy" decoding="async" onError={onImgErr}/>
      </button>
      <div>
        <button onClick={onClick} className="c-cartao-nome">{p.name}</button>
        {p.sub&&<p className="c-cartao-sub">{p.sub}</p>}
      </div>
      <p className="c-cartao-num">{semTabela(p)?TABELA_EM_REVISAO:<><b>{br(p.nutrition.protein)} g</b> de proteína, <b>{br(p.nutrition.kcal)}</b> kcal</>}, porção {p.portionLabel}</p>
      <div className="c-cartao-chips">
        <Chip tone={p.flags.gluten?"warn":"good"}>{textoGluten(p)}</Chip>
        {!p.flags.lactose&&<Chip tone="good">Zero lactose</Chip>}
        {proteinClaim(p)&&<Chip tone="good">{frase(proteinClaim(p))}</Chip>}
        {sugarClaim(p)&&<Chip tone="good">Sem adição de açúcares</Chip>}
        {p.estimated&&<Chip tone="neutral">{p.emValidacao?"Ficha em validação":"Macros estimados"}</Chip>}
      </div>
      {lupaFrontal(p).map(l=><span key={l} className="c-lupa">ALTO EM {l}</span>)}
      {ALLERGENS[p.id]?.length>0&&<p className="c-alergico">ALÉRGICOS: CONTÉM {ALLERGENS[p.id].join(", ")}.</p>}
      <div className="c-cartao-pe">
        <button onClick={onClick} className="c-btn c-btn-vazado">Ver ficha</button>
        <button onClick={onToggleCompare} disabled={!inCompare&&!canCompare} aria-pressed={inCompare} aria-label={inCompare?`Tirar ${p.name} da comparação`:canCompare?`Comparar ${p.name}`:"Máximo de 3 sabores"} className={`c-redondo${inCompare?" is-ligado":""}`} style={{opacity:(!inCompare&&!canCompare)?0.4:1}}><Scale size={18}/></button>
      </div>
    </article>
  );
}

/* ========== FICHA ========== */
// Valores Diários de Referência — IN 75/2020, Anexo II

function ProductDetail({productId,onBack,onSelectProduct,favorites,onToggleFav,compareIds,onToggleCompare,onCulpa}){
  const [protGoal,setProtGoal]=useState(120);
  const product=PRODUCTS.find(p=>p.id===productId);
  if(!product)return null;
  const n=product.nutrition;
  const per100=k=>n[k]*(100/product.serving);
  const pct=(v,r)=>Math.round((v/r)*100);
  const isFav=favorites.includes(product.id);
  const inCmp=compareIds.includes(product.id);
  const units=n.protein>0?Math.min(99,Math.ceil(protGoal/n.protein)):0;
  const lupas=lupaFrontal(product);
  const claim=proteinClaim(product);
  const allergens=ALLERGENS[product.id]||[];
  // sódio: valores não significativos (< 5 mg/porção) declaram 0 (IN 75, Anexo III)
  const sod=n.sodium<5?0:n.sodium, sod100=per100("sodium")<5?0:per100("sodium");
  const ROWS=[
    {k:"kcal",l:"Valor energético (kcal)",v100:Math.round(per100("kcal")),v:n.kcal,u:"",vd:pct(n.kcal,VD.kcal)},
    {k:"carbs",l:"Carboidratos",v100:per100("carbs"),v:n.carbs,u:"g",vd:pct(n.carbs,VD.carbs)},
    {k:"sugars",l:"Açúcares totais",v100:per100("sugars"),v:n.sugars,u:"g",ind:true},
    {k:"added",l:"Açúcares adicionados",v100:per100("addedSugars"),v:n.addedSugars,u:"g",ind:true,vd:pct(n.addedSugars,VD.addedSugars)},
    {k:"protein",l:"Proteínas",v100:per100("protein"),v:n.protein,u:"g",vd:pct(n.protein,VD.protein),main:true},
    {k:"fat",l:"Gorduras totais",v100:per100("fat"),v:n.fat,u:"g",vd:pct(n.fat,VD.fat)},
    {k:"satFat",l:"Gorduras saturadas",v100:per100("satFat"),v:n.satFat,u:"g",vd:pct(n.satFat,VD.satFat),ind:true},
    {k:"trans",l:"Gorduras trans",v100:per100("transFat"),v:n.transFat,u:"g",ind:true},
    {k:"fiber",l:"Fibras alimentares",v100:per100("fiber"),v:n.fiber,u:"g",vd:pct(n.fiber,VD.fiber)},
    {k:"sodium",l:"Sódio",v100:sod100,v:sod,u:"mg",vd:pct(sod,VD.sodium)},
  ].map(r=>({...r,v100:r.u==="mg"?Math.round(r.v100):r.u==="g"?Math.round(r.v100*10)/10:r.v100}));
  const similar=PRODUCTS.filter(p=>p.id!==product.id&&p.moods.some(m=>product.moods.includes(m))).slice(0,3);
  const v=visualPicole(product.id);
  return(
    <div className="c-pagina fade">
        <div className="no-print" style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,marginBottom:20,flexWrap:"wrap"}}>
          <button onClick={onBack} className="c-volta"><ArrowLeft size={17}/>{product.category==="gelato"?"Todos os gelatos":"Todos os Bentôlés"}</button>
          <button onClick={()=>window.print()} className="c-btn c-btn-vazado"><Printer size={17}/>Imprimir ou salvar PDF</button>
        </div>
        {/* Cabeçalho visível apenas na impressão */}
        <div className="print-only" style={{display:"none",justifyContent:"space-between",alignItems:"flex-end",borderBottom:`2px solid ${T.ink}`,paddingBottom:10,marginBottom:18}}>
          <div style={{display:"flex",alignItems:"center",gap:12}}>
            <BentoLogo size={48}/>
            <div>
              <div className="fd" style={{fontSize:20,color:T.ink}}>Bentô Gelatos</div>
              <div className="fb" style={{fontSize:13,color:T.inkSoft}}>Ficha técnica e informação nutricional</div>
            </div>
          </div>
          <div className="fb" style={{fontSize:13,color:T.inkSoft,textAlign:"right"}}>{product.name}<br/>Emitido em {new Date().toLocaleDateString("pt-BR")}</div>
        </div>
        <div className="c-ficha print-grid">
          {/* ESQUERDA */}
          <div className="c-coluna">
            <div className={`c-abre n-cor${v?"":" is-papel"}`} style={v?v.estilo:undefined}>
              <div className={`c-abre-foto${v?" is-picole":""}`}>
                <img src={fotoSabor(product)} alt={product.name} onError={onImgErr}/>
                <div className="c-abre-acoes no-print">
                  <button onClick={onToggleFav} aria-pressed={isFav} aria-label={isFav?"Remover dos favoritos":"Adicionar aos favoritos"} className={`c-redondo${isFav?" is-ligado":""}`}><Heart size={18} fill={isFav?"currentColor":"none"}/></button>
                  <button onClick={onToggleCompare} aria-pressed={inCmp} aria-label={inCmp?"Tirar da comparação":"Adicionar à comparação"} className={`c-redondo${inCmp?" is-ligado":""}`}><Scale size={18}/></button>
                </div>
              </div>
              <div className="c-abre-texto">
                <div>
                  <h1 className="c-h1">{product.name}</h1>
                  {product.sub&&<p className="c-lead" style={{marginTop:12}}>{product.sub}</p>}
                </div>
                <p style={{margin:0,fontSize:16,lineHeight:1.55}}>{product.description}</p>
                {/* Alegações nutricionais — nomenclatura RDC 54/2012 (açúcares, proteína, fibras) */}
                <div className="c-cartao-chips">
                  <Chip tone={product.flags.gluten?"warn":"good"}>{textoGluten(product)}</Chip>
                  {!product.flags.lactose&&<Chip tone="good">Zero lactose</Chip>}
                  {sugarClaim(product)&&<Chip tone="good">Sem adição de açúcares</Chip>}
                  {claim&&<Chip tone="good">{frase(claim)}</Chip>}
                  {fiberClaim(product)&&<Chip tone="good">{frase(fiberClaim(product))}</Chip>}
                  {product.emValidacao&&<Chip tone="neutral">Ficha em validação</Chip>}
                </div>
                {/* Frase complementar OBRIGATÓRIA junto à alegação (RDC 54/2012) quando há açúcares próprios */}
                {sugarClaim(product)&&<p style={{margin:0,fontSize:14,lineHeight:1.45,color:"var(--vt-suave)"}}>
                  {sugarClaim(product).note} Este não é um alimento baixo ou reduzido em valor energético.
                </p>}
                {lupas.length>0&&(
                  <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}>
                    {lupas.map(l=><span key={l} className="c-lupa">ALTO EM {l}</span>)}
                    <span style={{fontSize:13,color:"var(--vt-suave)"}}>Rotulagem frontal, RDC 429/2020 (por 100 g)</span>
                  </div>
                )}
                {onCulpa&&product.category==="gelato"&&<button onClick={()=>tk("Ficha · Sem culpa-ômetro",onCulpa)} className="c-btn c-btn-vazado no-print">Comparar com o sorvete comum</button>}
              </div>
            </div>
            {/* Calculadora */}
            {!semTabela(product)&&<div className="c-bloco n-cor is-ceu no-print">
              <h3>Quanto dá a sua meta de proteína?</h3>
              <label style={{display:"flex",alignItems:"center",gap:14,fontSize:16}}>
                <span style={{position:"absolute",width:1,height:1,overflow:"hidden",clipPath:"inset(50%)"}}>Meta diária de proteína em gramas</span>
                <input type="range" min={30} max={250} value={protGoal} onChange={e=>setProtGoal(Number(e.target.value))} style={{flex:1,minHeight:44,accentColor:"rgb(24 36 46)"}}/>
                <b className="fm" style={{minWidth:58,textAlign:"right"}}>{protGoal} g</b>
              </label>
              <p style={{fontSize:16,lineHeight:1.5,color:"var(--vt-suave)"}}><b style={{color:"var(--vt-tinta)"}}>{units} {product.category==="gelato"?(units===1?"porção":"porções"):(units===1?"picolé":"picolés")}</b> somam {br(Math.round(n.protein*units))} g de proteína e {Math.round(n.kcal*units).toLocaleString("pt-BR")} kcal. É conta, não recomendação de consumo.</p>
            </div>}
          </div>
          {/* DIREITA */}
          <div className="c-coluna">
            {/* Tabela */}
            <div className="nutri-print" style={{background:T.surface,borderRadius:32,overflow:"hidden"}}>
              <div className="c-tabela-topo n-cor is-verde">
                <h2>Informação nutricional</h2>
                <p>Porções por embalagem: {product.category==="gelato"?"variável (granel)":"1"}. Porção: {product.portionLabel}.</p>
              </div>
              {!semTabela(product)&&<div style={{padding:"8px 26px"}}>
                <div className="c-tab-linha" style={{color:T.inkSoft,fontSize:14}}><span>Nutriente</span><span>100 g</span><span>Porção</span><span>%VD*</span></div>
                {ROWS.map(row=>(
                  <div key={row.k} className="c-tab-linha" style={{fontWeight:row.main?600:400}}>
                    <span style={{paddingLeft:row.ind?16:0}}>{row.l}</span>
                    <span style={{color:T.inkSoft}}>{br(row.v100)}{row.u&&` ${row.u}`}</span>
                    <span>{br(row.v)}{row.u&&` ${row.u}`}</span>
                    <span style={{color:T.inkSoft}}>{row.vd!=null?`${row.vd}%`:"—"}</span>
                  </div>
                ))}
              </div>}
              <div style={{background:T.bgWarm,padding:"18px 26px 20px",display:"grid",gap:8,fontSize:14,lineHeight:1.5,color:T.inkSoft}}>
                {!semTabela(product)&&<><p style={{margin:0}}>*Percentual de valores diários fornecidos pela porção (dieta de 2.000 kcal, IN 75/2020).</p>
                <p style={{margin:0}}>Tabela nutricional conforme <strong>RDC 429/2020</strong> e <strong>IN 75/2020</strong>; alegações nutricionais conforme <strong>RDC 54/2012</strong> (ANVISA).</p></>}
                {product.hasPolyols&&<p style={{margin:0,color:"#6B3C12"}}>Contém polióis. <strong>{AVISO_POLIOL}</strong> (RDC 727/2022, art. 25)</p>}
                {product.emValidacao&&<p style={semTabela(product)?{margin:0,fontSize:16,color:T.ink}:{margin:0}}>{avisoValidacao(product)}</p>}
                {avisoMarcas([product])&&<p style={{margin:0}}>{avisoMarcas([product])}</p>}
                {product.estimated&&!product.emValidacao&&<p style={{margin:0}}>Valores nutricionais <strong>estimados</strong> por analogia de formulação, sujeitos a confirmação por análise laboratorial antes do uso em rótulo.</p>}
              </div>
            </div>
            {/* Alérgicos — RDC 26/2015: caixa alta e negrito são exigência, não estilo */}
            <div className="nutri-print" style={{background:"#fff",border:"2px solid #000",borderRadius:20,padding:"18px 24px"}}>
              <div className="fb" style={{fontSize:14,color:T.inkSoft,marginBottom:8}}>Informação ao alérgico, RDC 26/2015</div>
              <div className="fb" style={{fontSize:15,color:"#000",fontWeight:700,lineHeight:1.5,textTransform:"uppercase"}}>
                {allergens.length>0?`Alérgicos: contém ${allergens.join(", ")}.`:"Alérgicos: não contém alérgenos de declaração obrigatória."}
              </div>
              <div className="fb" style={{fontSize:15,color:"#000",fontWeight:700,lineHeight:1.5,textTransform:"uppercase",marginTop:4}}>
                Alérgicos: pode conter {PODE_CONTER.join(", ")}.
              </div>
              <div className="fb" style={{fontSize:15,color:"#000",fontWeight:700,marginTop:8,textTransform:"uppercase"}}>
                {glutenAConfirmar(product)?"Glúten: em confirmação com os fornecedores. Quem não pode consumir glúten deve confirmar com a equipe antes.":textoGluten(product)+"."}
              </div>
            </div>
            {/* Ingredientes */}
            {(()=>{const ordered=orderIngredients(product.ingredients);return(
            <div className="c-bloco">
              <h3>Ingredientes</h3>
              <p style={{fontSize:16,lineHeight:1.6}}>{ordered.map(i=>i.name).join(", ")}.</p>
              {ordered.filter(i=>i.note).map((i,k)=><p key={k} className="c-nota" style={{marginTop:10}}>{i.name}: {i.note}.</p>)}
            </div>
            );})()}
            {/* Ficha */}
            <div className="c-bloco">
              <h3>Ficha de produção</h3>
              {[{l:"Rendimento",v:product.yield},{l:"Porção",v:product.portionLabel},{l:"Linha",v:product.category==="gelato"?"Gelato (vitrine)":"Picolé Bentôlé"}].map((r,i)=>(
                <div key={r.l} style={{display:"grid",gridTemplateColumns:"116px 1fr",gap:12,padding:"11px 0",borderTop:i?`1px solid ${T.borderSoft}`:"none",fontSize:16}}>
                  <span style={{color:T.inkSoft}}>{r.l}</span><span>{r.v}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        {/* Similares */}
        {similar.length>0&&(
          <div className="no-print" style={{marginTop:"clamp(48px,6vw,80px)"}}>
            <h2 className="c-h2" style={{marginBottom:26}}>Do mesmo momento</h2>
            <div className="c-grade">
              {similar.map(p=>{const vs=visualPicole(p.id);return(
                <button key={p.id} onClick={()=>onSelectProduct(p.id)} className="c-cartao" style={{border:"none",background:"none",padding:0,color:"inherit",textAlign:"left",fontFamily:"inherit"}}>
                  <span className={`c-cartao-foto${vs?" is-picole":""}`} style={vs?vs.estilo:undefined}><img src={fotoSabor(p)} alt="" loading="lazy" decoding="async" onError={onImgErr}/></span>
                  <span className="c-cartao-nome">{p.name}</span>
                  <span className="c-cartao-num">{semTabela(p)?TABELA_EM_REVISAO:<><b>{br(p.nutrition.protein)} g</b> de proteína, <b>{br(p.nutrition.kcal)}</b> kcal</>}</span>
                </button>
              );})}
            </div>
          </div>
        )}
    </div>
  );
}

/* ========== APP ========== */

const ContratoPage = lazy(() => import("./ContratoPage.jsx"));
// Assinatura do cliente: só o TOKEN vem na URL — o contrato vem do servidor.
const AssinaturaPage = lazy(() => import("./AssinaturaPage.jsx"));

const PrivacidadePage = lazy(() => import("./PrivacidadePage.jsx"));


const TermosPage = lazy(() => import("./TermosPage.jsx"));
const PortfolioPage = lazy(() => import("./PortfolioPage.jsx"));
const TrabalhePage = lazy(() => import("./TrabalhePage.jsx"));

/* ========== MINIS FLUTUANTES (casquinhas e picolés gerados por IA) ==========
   Imagens premium geradas via gpt-image-1 com fundo TRANSPARENTE
   (public/treats/*.webp, 14-18KB cada), vagando em parallax ENTRE o
   filme de fundo e os cards (z -1, depois do WorldFundo no DOM): cada
   mini tem velocidade, giro, profundidade (blur) e opacidade próprios;
   recicla ao sair da tela — a rolagem comanda (sempre ativa); só o
   balanço ocioso respeita reduced-motion. aria-hidden, sem hit. */
const TREAT_CFG=[
  // [asset, esq%, topo(vh), tam, parallax, rotBase, blur, opacidade]
  ["picole-pistache",    4,  18, 52, .16, -14, 0,   .62],
  ["casquinha-morango", 86,  34, 60, .24,  10, 0,   .68],
  ["picole-morango",    79,  70, 40, .10,  18, 1.2, .5 ],
  ["casquinha-creme",    7,  92, 44, .20,  -8, .8,  .56],
  ["picole-morango",    89, 118, 54, .14,   6, 0,   .62],
  ["casquinha-pistache", 3, 142, 36, .27, -16, 1.4, .46],
  ["picole-pistache",   82, 168, 48, .19,  12, .6,  .56],
  ["casquinha-pistache",10, 190, 56, .12,  -6, 0,   .62],
];
function FloatingTreats(){
  const ref=useRef(null);
  const[reduced]=useState(()=>{try{return window.matchMedia("(prefers-reduced-motion: reduce)").matches;}catch{return false;}});
  useEffect(()=>{
    const root=ref.current;if(!root)return;
    const els=[...root.children];
    let raf=0,alive=true;
    const paint=(now)=>{
      const sy=window.scrollY,vh=window.innerHeight;
      const span=vh+300;
      els.forEach((el,i)=>{
        const c=TREAT_CFG[i];
        let y=(c[2]/100)*vh - sy*c[4];
        y=((y%span)+span)%span-150;                       // recicla verticalmente
        const bob=reduced?0:Math.sin(now/1500+i*1.7)*6;   // respiração ociosa
        const rot=c[5]+sy*0.012*(i%2?1:-1);               // giro preso ao scroll
        el.style.transform=`translate3d(0,${(y+bob).toFixed(1)}px,0) rotate(${rot.toFixed(1)}deg)`;
      });
    };
    if(reduced){
      // sem bob não há animação autônoma: atualiza só por evento (Codex #195)
      const on=()=>{if(!raf)raf=requestAnimationFrame((n)=>{raf=0;paint(n);});};
      window.addEventListener("scroll",on,{passive:true});
      window.addEventListener("resize",on);
      paint(0);
      return()=>{window.removeEventListener("scroll",on);window.removeEventListener("resize",on);if(raf)cancelAnimationFrame(raf);};
    }
    const loop=(now)=>{
      if(!alive)return;
      if(!document.hidden)paint(now);
      raf=requestAnimationFrame(loop);
    };
    raf=requestAnimationFrame(loop);
    return()=>{alive=false;cancelAnimationFrame(raf);};
  },[reduced]);
  return(
    <div ref={ref} aria-hidden="true" style={{position:"fixed",inset:0,zIndex:-1,pointerEvents:"none",overflow:"hidden"}}>
      {TREAT_CFG.map((c,i)=>(
        <div key={i} style={{position:"absolute",top:0,left:c[1]+"%",width:c[3],opacity:c[7],filter:c[6]?`blur(${c[6]}px)`:undefined,willChange:"transform"}}>
          <img src={`/treats/${c[0]}.webp`} alt="" loading="lazy" decoding="async" style={{display:"block",width:"100%",height:"auto"}}/>
        </div>
      ))}
    </div>
  );
}

/* ========== PUSH DE CAMPANHA — ENTREGA GRÁTIS (home, 1x por sessão) ==========
   Substitui o push da vaga de Social Media, encerrado.
   Só aparece quando o TOTEM diz que há entrega grátis ativa — o site não
   anuncia promoção por conta própria. Desligou lá, some daqui (até 15s, que é
   o cache do endpoint). O texto é DOM sobre a arte, não está queimado na
   imagem: muda sem depender de gerar arte nova.
   Tocar leva ao pedido; o ✕ dispensa e não volta na mesma sessão. */
function EntregaPush({site}){
  useMinuto();
  const cfg=useEntregaEstado();
  const pc=(site&&site.push)||null;
  const[open,setOpen]=useState(false);
  const gratis=(()=>{
    if(!cfg) return null;
    const fonte=cfg.lojas||cfg.stores||cfg;
    const lista=Array.isArray(fonte)?fonte:Object.values(fonte).filter(v=>v&&typeof v==="object");
    return lista.find(e=>entregaAgora(e)&&(e.gratis??e.entregaGratis??e.free))||null;
  })();
  // O painel decide QUAL push aparece. "entrega" continua amarrado ao totem:
  // só abre se houver entrega grátis de verdade. "lancamento" é texto livre da
  // equipe e não depende de estado nenhum. "nenhum" desliga.
  const tipo=pc?pc.tipo:"entrega";
  const mostra=tipo==="lancamento"?true:(tipo==="entrega"?!!gratis:false);
  useEffect(()=>{
    if(!mostra) return;
    try{ if(sessionStorage.getItem("bento:push:"+tipo)) return; }catch{/* */}
    const t=setTimeout(()=>{
      try{ sessionStorage.setItem("bento:push:"+tipo,"1"); }catch{/* */}
      setOpen(true);
    },2600);
    return()=>clearTimeout(t);
  },[mostra,tipo]);
  const fechar=useCallback(()=>setOpen(false),[]);
  // cruzou as 20h (ou desligaram o grátis) com o push aberto: ele se recolhe
  useEffect(()=>{ if(!mostra) setOpen(false); },[mostra]);
  return open?<EntregaPushModal onClose={fechar} pc={pc}/>:null;
}
// Arte padrão por tipo de push: a cena de entrega só serve ao push de entrega.
// Num "lancamento" sem imagem escolhida no painel, a sacola seria fora de assunto.
const ARTE_PUSH={entrega:{src:"/banners/push-entrega.webp",w:1400,h:842},
                 lancamento:{src:"/banners/cardapio.webp",w:1600,h:686}};
function EntregaPushModal({onClose:fechar,pc}){
  useModal(fechar);
  const arte=ARTE_PUSH[(pc&&pc.tipo)]||ARTE_PUSH.entrega;
  const t={etiqueta:(pc&&pc.etiqueta)||"Por tempo limitado",
           titulo:(pc&&pc.titulo)||"Entrega grátis em Vitória",
           linha:(pc&&pc.linha)||"Praia do Canto e região. Peça pelo site e a entrega é por nossa conta.",
           botao:(pc&&pc.botao)||"Pedir agora",
           href:(pc&&pc.href)||PEDIR_URL,
           imagem:(pc&&pc.imagem)||arte.src};
  const ir=()=>{ tk("Push · "+t.titulo); try{window.open(t.href,"_blank","noopener");}catch{/* */} fechar(); };
  return(
    <div className="fade no-print" role="dialog" aria-modal="true" aria-label={t.titulo} onClick={fechar}
      style={{position:"fixed",inset:0,zIndex:420,background:"rgba(31,35,23,0.55)",backdropFilter:"blur(4px)",display:"flex",alignItems:"center",justifyContent:"center",padding:18}}>
      <div className="rise" style={{position:"relative",maxWidth:430,width:"100%"}} onClick={(e)=>e.stopPropagation()}>
        <button onClick={ir} className="fb" style={{display:"block",width:"100%",padding:0,border:"none",cursor:"pointer",textAlign:"left",
          borderRadius:22,overflow:"hidden",background:T.surface,boxShadow:"0 24px 60px rgba(31,35,23,.35)"}}>
          <span style={{display:"block",position:"relative"}}>
            <img src={t.imagem} width={arte.w} height={arte.h} alt=""
              style={{display:"block",width:"100%",height:"auto",objectFit:"cover"}}/>
          </span>
          <span style={{display:"block",padding:"18px 20px 20px",background:T.ink,color:T.bg}}>
            <span className="fm" style={{display:"block",fontSize:13,color:"#C9A24A"}}>{t.etiqueta}</span>
            <span className="fd" style={{display:"block",fontFamily:"'Fraunces',Georgia,serif",fontSize:26,lineHeight:1.15,fontWeight:600,marginTop:8}}>
              {t.titulo}
            </span>
            <span className="fb" style={{display:"block",fontSize:15,color:"#CFC9B4",marginTop:7,lineHeight:1.5}}>
              {t.linha}
            </span>
            <span className="fb" style={{display:"inline-block",marginTop:14,background:"#C9A24A",color:T.ink,borderRadius:999,padding:"11px 20px",fontSize:15,fontWeight:700}}>
              {t.botao}
            </span>
          </span>
        </button>
        <button onClick={fechar} aria-label="Fechar"
          style={{position:"absolute",top:10,right:10,width:38,height:38,borderRadius:"50%",border:"none",cursor:"pointer",
            background:"rgba(31,35,23,.55)",color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",backdropFilter:"blur(6px)"}}>
          <X size={19}/>
        </button>
      </div>
    </div>
  );
}

/* ========== HORÁRIOS DAS LOJAS (banner flutuante) ========== */
// derivado da fonte única LOJAS (src/shared.jsx) — dias/resumo vivem lá
// derivado da fonte única LOJAS, com o horário do painel por cima quando houver
const horariosDe=(cfg)=>lojasComConfig(cfg).map(l=>({loja:l.nome,dias:l.dias,resumo:l.resumo}));
function StoreHours(){
  const site=useSiteConfig();
  const[open,setOpen]=useState(false);
  const{wd,cur}=useMemo(()=>nowSP(),[]);
  const HORARIOS=useMemo(()=>horariosDe(site),[site]);
  const anyOpen=HORARIOS.some(s=>abertaAgora(s.dias,wd,cur));
  return(
    <div className="no-print" data-flutuante="" style={{position:"fixed",right:16,bottom:16,zIndex:130,display:"flex",flexDirection:"column",alignItems:"flex-end",gap:10,maxWidth:"calc(100vw - 32px)"}}>
      {open&&(
        <div className="rise" style={{background:T.surface,border:`1px solid ${T.border}`,borderRadius:18,boxShadow:"0 26px 64px -30px rgba(35,38,25,.55)",padding:"16px 18px",width:308,maxWidth:"calc(100vw - 32px)"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
            <div className="fm" style={{fontSize:13,color:T.pistacheDark}}>Horários das lojas</div>
            <button onClick={()=>setOpen(false)} aria-label="Fechar" style={{background:"none",border:"none",color:T.inkSoft,cursor:"pointer",lineHeight:0,padding:0}}><X size={16}/></button>
          </div>
          {HORARIOS.map(s=>{const ab=abertaAgora(s.dias,wd,cur);return(
            <div key={s.loja} style={{padding:"11px 0",borderTop:`1px solid ${T.border}`}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}>
                <div className="fd" style={{fontSize:15.5,color:T.ink}}>{s.loja}</div>
                <span className="fm" style={{fontSize:13,fontWeight:700,color:ab?"#2E7D32":"#A46A6A",background:ab?"#E7F1E4":"#F3E9E7",borderRadius:999,padding:"3px 9px"}}>{ab?"Aberta agora":"Fechada"}</span>
              </div>
              <div style={{marginTop:6}}>
                {s.resumo.map(([d,h])=>(
                  <div key={d} className="fb" style={{display:"flex",justifyContent:"space-between",fontSize:14,padding:"2px 0"}}>
                    <span style={{color:T.inkSoft}}>{d}</span>
                    <span style={{color:h==="fechado"?T.inkSoft:T.ink,fontWeight:h==="fechado"?400:500}}>{h}</span>
                  </div>
                ))}
              </div>
            </div>
          );})}
          <div className="fb" style={{fontSize:13,color:T.inkSoft,marginTop:8,lineHeight:1.4}}>Vitória/ES · fusos e feriados podem variar.</div>
        </div>
      )}
      <button onClick={()=>setOpen(o=>!o)} aria-label="Horários das lojas" className="fb hl" style={{display:"flex",alignItems:"center",gap:9,background:T.pistacheDark,color:"#fff",border:"none",borderRadius:999,padding:"12px 18px",fontSize:15,fontWeight:600,cursor:"pointer",boxShadow:"0 16px 32px -14px rgba(70,88,58,.65)"}}>
        <Clock size={16}/>
        <span>Horários</span>
        <span style={{width:9,height:9,borderRadius:"50%",background:anyOpen?"#8BE79A":"#E4A6A6",boxShadow:anyOpen?"0 0 0 3px rgba(139,231,154,.28)":"none"}}/>
      </button>
    </div>
  );
}

/* ========== CONQUISTAS (selos locais, sem backend) ========== */
const BADGES=[
  {id:"sommelier",icon:Target,title:"Sommelier Bentô",desc:"Completou o quiz de sabor"},
  {id:"explorador",icon:Search,title:"Explorador",desc:"Viu 5 fichas de sabores"},
  {id:"colecionador",icon:Heart,title:"Colecionador",desc:"Guardou 3 favoritos"},
  {id:"mestre-pote",icon:Beaker,title:"Mestre do Pote",desc:"Montou um pote com 20g+ de proteína"},
  {id:"sem-culpa",icon:Sparkles,title:"Sem Culpa",desc:"Compartilhou a Bentô no story"},
];

/* Link que abre um fluxo direto (/?eventos, /?tabelas, /?parceria, /?ia…). Quem
   chega por ele veio da home nova: a home clássica não aparece atrás, e fechar
   o fluxo devolve a pessoa ao site novo, no ponto em que ela estava. A home
   clássica só abre em /?classico e em /?amigo (o Clube só existe nela). */
const FLUXOS=["eventos","parceria","franquia","ia","tabela","tabelas","cardapio"];
function abriuFluxo(){
  try{const p=new URLSearchParams(window.location.search);return !["classico","classic","amigo"].some(k=>p.has(k))&&FLUXOS.some(k=>p.has(k));}catch{return false;}
}
let saindo=false;
function voltarAoSite(){
  if(saindo)return; saindo=true;
  const inicio=()=>window.location.assign("/");
  try{
    if(window.history.length>1&&document.referrer&&new URL(document.referrer).origin===window.location.origin){
      // Se o "voltar" não sair daqui (não havia página antes), vai para o início.
      const t=setTimeout(inicio,700);
      window.addEventListener("pagehide",()=>clearTimeout(t),{once:true});
      // Voltou para cá pelo "avançar" do navegador: a página sai do cache viva.
      window.addEventListener("pageshow",(e)=>{if(e.persisted)window.location.reload();},{once:true});
      window.history.back();
      return;
    }
  }catch{/* */}
  inicio();
}

export default function App(){
  const[fluxo]=useState(abriuFluxo);
  const[assinar]=useState(()=>{ // link do cliente ?assinar=<token>
    try{ return new URLSearchParams(window.location.search).get("assinar")||null; }catch{ return null; }
  });
  const[contrato]=useState(()=>{ // link interno ?contrato=<base64> vindo do orçamento de eventos
    try{
      const p=new URLSearchParams(window.location.search).get("contrato");
      return p?JSON.parse(decodeURIComponent(escape(atob(p.replace(/-/g,"+").replace(/_/g,"/"))))):null;
    }catch{return null;}
  });
  const[privacidade]=useState(()=>{try{return new URLSearchParams(window.location.search).has("privacidade");}catch{return false;}});
  const[termos]=useState(()=>{try{return new URLSearchParams(window.location.search).has("termos");}catch{return false;}});
  const[portfolio]=useState(()=>{try{return new URLSearchParams(window.location.search).has("portfolio");}catch{return false;}});
  const[vagas]=useState(()=>{try{return new URLSearchParams(window.location.search).has("vagas");}catch{return false;}});

  const[view,setView]=useState(()=>{try{const p=new URLSearchParams(window.location.search);return(p.has("tabela")||p.has("tabelas"))?"tabelas":"home";}catch{return "home";}});
  const[category,setCat]=useState(null);
  const[productId,setProd]=useState(null);
  const[showQuiz,setShowQuiz]=useState(false);
  const[showCmp,setShowCmp]=useState(false);
  const[showPote,setShowPote]=useState(false);
  const[showPitch,setShowPitch]=useState(false);
  const[showCardapio,setShowCardapio]=useState(()=>{try{return new URLSearchParams(window.location.search).has("cardapio");}catch{return false;}});
  const[showRevenda,setShowRevenda]=useState(false);
  const[showParceria,setShowParceria]=useState(()=>{try{const p=new URLSearchParams(window.location.search);return p.has("parceria")||p.has("franquia");}catch{return false;}});
  // Pedido próprio: só a loja Praia do Canto atende online hoje, então não há
  // escolha de loja — o botão leva direto para a tela de pedido.
  // bentogelateria.com/pedir é o link curto (redirect no vercel.json).
  // Todo caminho de pedido do site vai DIRETO para a tela de pedido. Já existiu
  // aqui um seletor de loja, e ele saiu: o /pedir já pergunta a loja e se é
  // entrega ou retirada, então o seletor fazia o cliente responder duas vezes a
  // mesma coisa. Se um dia precisar de escolha antes, ela tem de substituir a
  // pergunta do totem — não somar a ela.
  const abrirPedido=useCallback(()=>{ tk("Pedido · Abriu tela de pedido"); try{window.open(PEDIR_URL,"_blank","noopener");}catch{/* */} },[]);
  const[showFaq,setShowFaq]=useState(false);
  const[showCulpa,setShowCulpa]=useState(false);
  const[showGLP1,setShowGLP1]=useState(false);
  const[showEventos,setShowEventos]=useState(()=>{try{return new URLSearchParams(window.location.search).has("eventos");}catch{return false;}});
  // Convidados já informados na conversa com a IA: o orçamento abre com eles.
  const[evConv,setEvConv]=useState(null);
  // Bentô IA: ?ia abre a conversa; ?ia=pergunta já pergunta (link de bio, QR).
  const[ia,setIa]=useState(()=>{try{const p=new URLSearchParams(window.location.search);if(!p.has("ia"))return null;const q=(p.get("ia")||"").trim().slice(0,300);return{pergunta:q||null,focar:!q};}catch{return null;}});
  const iaAtiva=useIAAtiva();
  const abrirIA=useCallback((pergunta)=>{tk("Bentô IA · Abrir");setIa({pergunta:pergunta||null,focar:!pergunta});},[]);
  // A pergunta do link já foi lida: sai da URL, senão recarregar a página
  // mandaria a mesma pergunta de novo (e gastaria outra chamada à IA).
  useEffect(()=>{try{const u=new URL(window.location.href);if(u.searchParams.has("ia")){u.searchParams.delete("ia");window.history.replaceState(window.history.state,"",u.pathname+(u.search||"")+u.hash);}}catch{/* */}},[]);
  const[compareIds,setCmpIds]=useState(()=>{try{return JSON.parse(localStorage.getItem("bento:cmp")||"[]");}catch{return[];}});
  useEffect(()=>{try{localStorage.setItem("bento:cmp",JSON.stringify(compareIds));}catch{}},[compareIds]);
  const[favorites,setFavs]=useState(()=>{try{return JSON.parse(localStorage.getItem("bento:favs")||"[]");}catch{return[];}});
  useEffect(()=>{try{localStorage.setItem("bento:favs",JSON.stringify(favorites));}catch{}},[favorites]);
  const[showFavs,setShowFavs]=useState(false);
  // Último resultado do quiz — persiste e vira card "Seu sabor" na home (razão de retorno).
  const[quizResult,setQuizResult]=useState(()=>{try{return JSON.parse(localStorage.getItem("bento:quiz")||"null");}catch{return null;}});
  useEffect(()=>{try{quizResult?localStorage.setItem("bento:quiz",JSON.stringify(quizResult)):localStorage.removeItem("bento:quiz");}catch{}},[quizResult]);
  // Conquistas: persistem em localStorage; modais disparam window event "bento:achieve".
  const[badges,setBadges]=useState(()=>{try{return JSON.parse(localStorage.getItem("bento:badges")||"[]");}catch{return[];}});
  const[toastBadge,setToastBadge]=useState(null);
  const awardBadge=useCallback((id)=>{
    setBadges(prev=>{
      if(prev.includes(id))return prev;
      const b=BADGES.find(x=>x.id===id); if(!b)return prev;
      const next=[...prev,id];
      try{localStorage.setItem("bento:badges",JSON.stringify(next));}catch{}
      tk("Conquista · "+b.title);
      setToastBadge(b);
      return next;
    });
  },[]);
  useEffect(()=>{const h=(e)=>awardBadge(e.detail);window.addEventListener("bento:achieve",h);return()=>window.removeEventListener("bento:achieve",h);},[awardBadge]);
  useEffect(()=>{if(favorites.length>=3)awardBadge("colecionador");},[favorites,awardBadge]);
  const[culpaProdId,setCulpaProdId]=useState(null);
  const[showClube,setShowClube]=useState(false);
  // Indique-e-ganhe: guarda ?amigo=CODE e um id anônimo do visitante (dedupe da indicação).
  useEffect(()=>{try{
    const c=new URLSearchParams(window.location.search).get("amigo");
    if(c)localStorage.setItem("bento:amigo",c.toUpperCase().replace(/[^A-Z0-9]/g,""));
    if(!localStorage.getItem("bento:vid"))localStorage.setItem("bento:vid",((crypto&&crypto.randomUUID)?crypto.randomUUID():String(Math.random()).slice(2)+Date.now().toString(36)));
  }catch{/* */}},[]);
  const registrarIndicacao=useCallback(()=>{try{
    const amigo=localStorage.getItem("bento:amigo");
    if(!amigo||localStorage.getItem("bento:amigo:ok"))return;
    fetch("/api/clube",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"indicacao",ref:amigo,visitor:localStorage.getItem("bento:vid")||""}),keepalive:true})
      .then(r=>r.json()).then(j=>{if(j&&j.ok){localStorage.setItem("bento:amigo:ok","1");tk("Clube · Indicação registrada");}}).catch(()=>{});
  }catch{/* */}},[]);
  // Onboarding do Clube: 1 toast de boas-vindas com a primeira missão (1x por pessoa).
  useEffect(()=>{
    if(fluxo)return; // o Clube só existe na home clássica
    try{
      if(localStorage.getItem("bento:clube:hello"))return;
      localStorage.setItem("bento:clube:hello","1");
      const t=setTimeout(()=>{setToastBadge({icon:Sparkles,kicker:"Clube Bentô",title:"Primeira missão: descubra seu sabor ideal",ms:5200});},1800);
      return()=>clearTimeout(t);
    }catch{/* */}
  },[fluxo]);
  useEffect(()=>{window.scrollTo(0,0);},[view,productId]);
  // Algum overlay aberto? (inclui os que abrem por querystring: ?cardapio,
  // ?eventos, ?delivery, ?parceria…) Usado para não empilhar o push de campanha.
  const siteCfg=useSiteConfig();
  useVisual(siteCfg);
  const overlayAberto=showQuiz||showCmp||showFavs||showClube||showPote||showPitch||showCardapio||showParceria||showRevenda||showFaq||showCulpa||showGLP1||showEventos||!!ia;
  // O aviso espera a folha fechar: por cima dela, cobria o botão de fechar.
  useEffect(()=>{
    if(!toastBadge||overlayAberto) return;
    const t=setTimeout(()=>setToastBadge(null),toastBadge.ms||3800);
    return()=>clearTimeout(t);
  },[toastBadge,overlayAberto]);
  const goHome=useCallback(()=>{setView("home");setCat(null);setProd(null);},[]);
  // Fechou o que o link abriu e não sobrou tela: volta para a home nova.
  const vazio=fluxo&&view==="home"&&!overlayAberto;
  useEffect(()=>{if(vazio)voltarAoSite();},[vazio]);
  const[filtro,setFiltro]=useState("all");
  const openCat=useCallback((c,f)=>{setCat(c);setFiltro(f||"all");setView("list");},[]);
  const openProd=useCallback((id)=>{const p=PRODUCTS.find(x=>x.id===id);if(p){setCat(p.category);tk("Sabor · "+p.name);try{const n=(Number(localStorage.getItem("bento:fichas"))||0)+1;localStorage.setItem("bento:fichas",String(n));if(n>=5)awardBadge("explorador");}catch{}}setProd(id);setView("detail");},[awardBadge]);
  const backList=useCallback(()=>{setView(category?"list":"home");setProd(null);},[category]);
  const toggleCmp=useCallback((id)=>setCmpIds(prev=>prev.includes(id)?prev.filter(x=>x!==id):prev.length<3?[...prev,id]:prev),[]);
  // WebMCP: agentes de IA do navegador usam as ferramentas do site (buscar
  // sabor, ficha, lojas, evento) em vez de clicar às cegas. Registro único; as
  // ações apontam sempre para as funções atuais do App.
  const acoesAgente=useRef({});
  acoesAgente.current={
    abrirSabor:(id)=>{setIa(null);openProd(id);},
    abrirOrcamento:(n)=>{setIa(null);setEvConv(n);setShowEventos(true);},
    perguntar:(q)=>abrirIA(q),
  };
  useEffect(()=>registrarFerramentasWebMCP(acoesAgente),[]);
  const toggleFav=useCallback((id)=>setFavs(prev=>prev.includes(id)?prev.filter(x=>x!==id):[...prev,id]),[]);
  // A assinatura vem ANTES do contrato interno: se as duas chaves vierem na URL,
  // vale a do cliente, que é a que carrega o texto congelado do servidor.
  if(assinar) return(<><GStyle/><Suspense fallback={null}><AssinaturaPage token={assinar}/></Suspense></>);
  if(contrato) return(<><GStyle/><Suspense fallback={null}><ContratoPage data={contrato}/></Suspense></>);
  if(privacidade) return(<><GStyle/><Suspense fallback={null}><PrivacidadePage/></Suspense></>);
  if(termos) return(<><GStyle/><Suspense fallback={null}><TermosPage/></Suspense></>);
  if(portfolio) return(<><GStyle/><Suspense fallback={null}><PortfolioPage/></Suspense></>);
  if(vagas) return(<><GStyle/><Suspense fallback={null}><TrabalhePage/></Suspense></>);
  const classica=view==="home"&&!fluxo; // a home antiga
  return(
    <div className="shell fb gn" style={{background:classica?"transparent":T.bg,color:T.ink}}>
      <GStyle/>
      {/* filme 3D do atelier atrás dos cards da home (rolagem = tempo do filme) */}
      {classica&&<WorldFundo/>}
      {classica&&<FloatingTreats/>}
      {(classica||view!=="home")&&<Header onHome={goHome} compareCount={compareIds.length} onOpenCompare={()=>setShowCmp(true)} onQuiz={()=>setShowQuiz(true)} favorites={favorites} onOpenFavs={()=>{tk("Favoritos · Abrir coleção");setShowFavs(true);}}/>}
      {classica&&(<Home onTabelas={()=>setView("tabelas")} onPitch={()=>setShowPitch(true)} onCardapio={()=>setShowCardapio(true)} onParceria={()=>setShowParceria(true)} onDelivery={abrirPedido} onFaq={()=>setShowFaq(true)} onEventos={()=>setShowEventos(true)} onVagas={()=>{window.location.href="/?vagas";}} quiz={quizResult&&PRODUCTS.some(p=>p.id===quizResult.id)?quizResult:null} onQuizFicha={openProd} onQuizRefazer={()=>setShowQuiz(true)} onClube={()=>setShowClube(true)} clubeEarned={badges.length} onIA={iaAtiva?abrirIA:null}/>)}
      {view==="tabelas"&&<TabelasHub onSelect={openCat} onSelectProduct={openProd} onShakes={()=>{tk("Tabelas · Shakes");setView("shakes");}} onPote={()=>tk("Conversão · Monte seu pote",()=>setShowPote(true))} onQuiz={()=>setShowQuiz(true)} onBack={goHome} onCulpa={()=>setShowCulpa(true)} onGLP1={()=>setShowGLP1(true)}/>}
      {view==="shakes"&&<ShakesPage onBack={()=>setView("tabelas")} onDelivery={abrirPedido}/>}
      {view==="list"&&<ProductList category={category} filtroInicial={filtro} onBack={()=>setView("tabelas")} onSelectProduct={openProd} compareIds={compareIds} onToggleCompare={toggleCmp} onOpenCompare={()=>setShowCmp(true)}/>}
      {view==="detail"&&<ProductDetail productId={productId} onBack={backList} onSelectProduct={openProd} favorites={favorites} onToggleFav={()=>toggleFav(productId)} compareIds={compareIds} onToggleCompare={()=>toggleCmp(productId)} onCulpa={()=>{setCulpaProdId(productId);setShowCulpa(true);}}/>}
      <Suspense fallback={null}>
      {showQuiz&&<QuizModal onClose={()=>setShowQuiz(false)} onResult={(id)=>{tk("Conversão · Quiz concluído");setShowQuiz(false);openProd(id);}} onDelivery={()=>{setShowQuiz(false);abrirPedido();}} onSaved={(r)=>{setQuizResult(r);awardBadge("sommelier");registrarIndicacao();}}/>}
      {showCmp&&<CompareModal ids={compareIds} onClose={()=>setShowCmp(false)} onViewProduct={openProd}/>}
      {showFavs&&<FavoritesModal ids={favorites} onClose={()=>setShowFavs(false)} onViewProduct={(id)=>{setShowFavs(false);openProd(id);}} onCompare={(ids)=>{setCmpIds(ids);setShowFavs(false);setShowCmp(true);}} onDelivery={()=>{setShowFavs(false);abrirPedido();}} onToggleFav={toggleFav} badgeList={BADGES.map(b=>({id:b.id,icon:b.icon,title:b.title,desc:b.desc,earned:badges.includes(b.id)}))}/>}
      {showClube&&(()=>{
        const albumCount=(()=>{try{return JSON.parse(localStorage.getItem("bento:album")||"[]").length;}catch{return 0;}})();
        const fichasN=(()=>{try{return Number(localStorage.getItem("bento:fichas"))||0;}catch{return 0;}})();
        const missions=[
          {t:"Descubra seu sabor ideal (quiz)",done:!!quizResult,go:()=>{setShowClube(false);setShowQuiz(true);}},
          {t:"Explore 5 fichas de sabores",done:fichasN>=5||badges.includes("explorador"),go:()=>{setShowClube(false);setView("tabelas");}},
          {t:"Guarde 3 sabores favoritos",done:favorites.length>=3,go:()=>{setShowClube(false);setView("tabelas");}},
          {t:"Monte um pote com 20g+ de proteína",done:badges.includes("mestre-pote"),go:()=>{setShowClube(false);setShowPote(true);}},
          {t:"Compartilhe a Bentô no story",done:badges.includes("sem-culpa"),go:()=>{setShowClube(false);setShowCulpa(true);}},
          {t:"Complete o álbum da Copa (10 figurinhas)",done:albumCount>=10,go:()=>{window.open("https://totem.bentogelateria.com/album","_blank","noopener");}},
        ];
        const onMerged=(st)=>{
          if(!st)return;
          if(Array.isArray(st.badges)&&st.badges.length)setBadges(prev=>{const nx=[...new Set([...prev,...st.badges.filter(id=>BADGES.some(b=>b.id===id))])];try{localStorage.setItem("bento:badges",JSON.stringify(nx));}catch{}return nx;});
          if(st.quiz&&st.quiz.id&&PRODUCTS.some(p=>p.id===st.quiz.id))setQuizResult(prev=>(!prev||((st.quiz.ts||0)>=(prev.ts||0)))?st.quiz:prev);
          if(Array.isArray(st.album)&&st.album.length){try{const cur=JSON.parse(localStorage.getItem("bento:album")||"[]");localStorage.setItem("bento:album",JSON.stringify([...new Set([...cur,...st.album])]));}catch{}}
          if(st.fichas){try{const cur=Number(localStorage.getItem("bento:fichas"))||0;localStorage.setItem("bento:fichas",String(Math.max(cur,Number(st.fichas)||0)));}catch{}}
          if(Array.isArray(st.favs)&&st.favs.length)setFavs(prev=>[...new Set([...prev,...st.favs.filter(id=>PRODUCTS.some(p=>p.id===id))])]);
        };
        return <ClubeBento onClose={()=>setShowClube(false)} quiz={quizResult&&PRODUCTS.some(p=>p.id===quizResult.id)?quizResult:null} albumCount={albumCount} missions={missions} onMerged={onMerged} badgeList={BADGES.map(b=>({id:b.id,icon:b.icon,title:b.title,desc:b.desc,earned:badges.includes(b.id)}))}/>;
      })()}
      {showPote&&<PoteBuilder onClose={()=>setShowPote(false)} onDelivery={()=>{setShowPote(false);abrirPedido();}}/>}
      {showPitch&&<PitchDeck onClose={()=>setShowPitch(false)} onCatalog={()=>{setShowPitch(false);openCat("gelato");}} onFaq={()=>{setShowPitch(false);setShowFaq(true);}}/>}
      {showCardapio&&<div className="n-raiz"><CardapioOficial aoFechar={()=>setShowCardapio(false)}/></div>}
      {showParceria&&<SejaParceiro onClose={()=>setShowParceria(false)} onForm={()=>setShowRevenda(true)}/>}
      {showRevenda&&<SejaBento onClose={()=>setShowRevenda(false)}/>}
            {showFaq&&<FaqModal onClose={()=>setShowFaq(false)}/>}
      {showCulpa&&<CulpaModal productId={culpaProdId} onClose={()=>{setShowCulpa(false);setCulpaProdId(null);}} onDelivery={()=>{setShowCulpa(false);abrirPedido();}}/>}
      {showGLP1&&<GLP1Modal onClose={()=>setShowGLP1(false)} onSelectProduct={(id)=>{setShowGLP1(false);openProd(id);}} onTabelas={()=>{setShowGLP1(false);setView("tabelas");}} onDelivery={()=>{setShowGLP1(false);abrirPedido();}}/>}
      {showEventos&&<EventosModal convidadosInicial={evConv} onClose={()=>{setShowEventos(false);setEvConv(null);}}/>}
      {ia&&<BentoIA pergunta={ia.pergunta} focar={ia.focar} onClose={()=>setIa(null)}
        onFicha={(id)=>{setIa(null);openProd(id);}}
        onEventos={(n)=>{setIa(null);setEvConv(n);setShowEventos(true);}}
        onTabelas={()=>{setIa(null);setView("tabelas");}}/>}
      </Suspense>
      {(classica||view!=="home")&&<footer className="c-pe n-cor is-verde no-print">
        <div>
          <nav aria-label="Rodapé">
            <button onClick={()=>tk("Rodapé · Pedido próprio",abrirPedido)}>Pedir</button>
            <button onClick={()=>tk("Rodapé · Cardápio",()=>setShowCardapio(true))}>Cardápio</button>
            <button onClick={()=>tk("Rodapé · Seja Bentô",()=>setShowParceria(true))}>Seja Bentô</button>
            <button onClick={()=>tk("Rodapé · Conheça a Bentô",()=>setShowPitch(true))}>Conheça a Bentô</button>
            <a href="/?vagas" onClick={()=>tk("Rodapé · Vagas")}>Trabalhe conosco</a>
            <a href="/?portfolio=1" onClick={()=>tk("Rodapé · Portfólio")}>Portfólio</a>
            <a href="/tabela-nutricional.csv" download onClick={()=>tk("Download CSV")}>Tabela em CSV</a>
            <a href="/?privacidade=1">Privacidade</a>
            <a href="/?termos=1">Termos</a>
          </nav>
          <p>© {new Date().getFullYear()} ABB Gelateria Ltda, Bentô Gelatos, CNPJ 61.590.463/0001-45. Todos os direitos reservados. Conteúdo, layout e marca protegidos (Leis 9.610/98 e 9.279/96); cópia ou reprodução proibida.</p>
        </div>
      </footer>}
      {toastBadge&&!overlayAberto&&(()=>{const TI=toastBadge.icon;return(
        <div className="rise no-print n-cor is-verde" role="status" data-flutuante="" style={{position:"fixed",top:74,left:0,right:0,margin:"0 auto",width:"fit-content",boxSizing:"border-box",zIndex:400,display:"flex",alignItems:"center",gap:12,borderRadius:999,padding:"10px 20px",maxWidth:"calc(100vw - 30px)"}}>
          {TI?<TI size={18} style={{flexShrink:0}}/>:null}
          <div className="fb" style={{textAlign:"left",minWidth:0}}>
            <div style={{fontSize:13,color:"var(--vt-suave)"}}>{toastBadge.kicker||"Conquista desbloqueada"}</div>
            <div style={{fontSize:15,fontWeight:600,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{toastBadge.title}</div>
          </div>
        </div>
      );})()}
      {/* o push nunca monta sobre outro overlay: dois useModal disputariam o Esc
          (fechando o modal de baixo junto) e a arte cobriria o conteúdo aberto.
          Com todos fechados, o timer recomeça e o push aparece normalmente. */}
      {classica&&!overlayAberto&&<EntregaPush site={siteCfg}/>}
      {!fluxo&&<StoreHours/>}
      <Analytics/>
    </div>
  );
}
