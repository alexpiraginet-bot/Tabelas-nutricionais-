import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { ArrowLeft, ArrowRight, ChevronRight, Search, Leaf, Beaker, Filter, Heart, Scale, X, Sparkles, Target, Printer } from "lucide-react";
import { PRODUCTS, SHAKES, AVISO_POLIOL, MOOD_META, QUIZ, ALLERGENS, PODE_CONTER, lupaFrontal, proteinClaim, sugarClaim, glutenAConfirmar, semTabela, TABELA_EM_REVISAO } from "./data.js";
import { tk, award, T, LOJAS, DECK_URL, BentoLogo, GelatoSVG, PicoleSVG, ProductArt, MoodChip, Chip, MacroBar, useModal, useSemFlutuantes, Folha, usePrendeFoco, onImgErr, IMG_FB, VD, br, orderIngredients } from "./shared.jsx";
import { EV_PERS_DE, EV_POTINHOS, EV_UPGRADE_LOGISTICA, EV_TEM_UPGRADE, EV_FORMATOS, EV_FMT, EV_CABE, EV_MIN, EV_SUGERE, calcEvento } from "./eventos-regras.js";
import { limiteSabores, sugestaoEquilibrada, validarEscolhaSabores, resumoSabores } from "./ia/catalogo.js";
import { useIAAtiva } from "./ia/EntradaIA.jsx";
import EventoSabores from "./EventoSabores.jsx";

export function QuizModal({onClose,onResult,onDelivery,onSaved}){
  useModal(onClose);
  const [step,setStep]=useState(0);const [ans,setAns]=useState([]);const [done,setDone]=useState(false);const [result,setResult]=useState(null);
  const pick=(val)=>{
    const na=[...ans,val];
    if(step<QUIZ.length-1){setAns(na);setStep(step+1);}
    else{
      const[goal,restrict,moment]=na;
      let pool=[...PRODUCTS];
      if(restrict==="nogluten")pool=pool.filter(p=>!p.flags.gluten);
      if(restrict==="nolactose")pool=pool.filter(p=>!p.flags.lactose);
      if(restrict==="both")pool=pool.filter(p=>!p.flags.gluten&&!p.flags.lactose);
      const mm={proteina:"proteina",refrescante:"refrescante",indulgente:"indulgente",premium:"premium",postreino:"postreino",comfort:"comfort",lanche:"leve",surprise:null};
      const g=mm[goal],m2=mm[moment];
      const sc=pool.map(p=>({...p,score:(g&&p.moods.includes(g)?3:0)+(m2&&p.moods.includes(m2)?2:0)+Math.random()*0.5})).sort((a,b)=>b.score-a.score);
      const win=sc[0]||PRODUCTS[0];
      setResult(win);setDone(true);setAns(na);
      tk("Quiz · Concluído");
      try{onSaved&&onSaved({id:win.id,name:win.name,ts:Date.now()});}catch{/* */}
    }
  };
  // Imagem de story 1080×1350 com o resultado (mesmo padrão do Sem culpa-ômetro).
  function gerarImagemQuiz(p){
    return new Promise((resolve)=>{
      const c=document.createElement("canvas"); c.width=1080; c.height=1350; const x=c.getContext("2d");
      const g=x.createLinearGradient(0,0,0,1350); g.addColorStop(0,"#222B1A"); g.addColorStop(1,"#0E120B"); x.fillStyle=g; x.fillRect(0,0,1080,1350);
      x.textAlign="center";
      x.fillStyle="#B8C97A"; x.font="700 52px Georgia, serif"; x.fillText("BENTÔ", 540, 150);
      x.fillStyle="#9FB089"; x.font="600 26px Helvetica"; x.fillText("M E U   S A B O R   I D E A L", 540, 200);
      let fs=110; x.font=`800 ${fs}px Georgia, serif`;
      while(fs>54&&x.measureText(p.name).width>940){fs-=6;x.font=`800 ${fs}px Georgia, serif`;}
      x.fillStyle="#fff"; x.fillText(p.name, 540, 600);
      if(!semTabela(p)){
        x.fillStyle="#E3C46A"; x.font="800 96px Helvetica"; x.fillText(`${br(p.nutrition.protein)} g de proteína`, 540, 780);
        x.fillStyle="#E9EFDC"; x.font="600 40px Helvetica";
        x.fillText(`${p.nutrition.kcal} kcal · ${sugarClaim(p)?"sem adição de açúcares":br(p.nutrition.addedSugars)+" g de açúcar adicionado"}`, 540, 860);
      }
      x.fillStyle="#B8C97A"; x.font="italic 700 44px Georgia, serif"; x.fillText("Qual é o seu? Faça o quiz:", 540, 1150);
      x.fillStyle="#9FB089"; x.font="500 32px Helvetica"; x.fillText("bentogelateria.com", 540, 1215);
      c.toBlob(b=>resolve(b),"image/png");
    });
  }
  async function compartilharQuiz(){
    if(!result)return;
    tk("Compartilhar · Quiz");award("sem-culpa");
    const msg=`Meu sabor Bentô ideal é ${result.name}${semTabela(result)?"":`: ${br(result.nutrition.protein)} g de proteína e ${result.nutrition.kcal} kcal`}. Descubra o seu:`;
    const url="https://bentogelateria.com";
    try{
      const blob=await gerarImagemQuiz(result);
      const file=blob&&new File([blob],"meu-sabor-bento.png",{type:"image/png"});
      if(file&&navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],text:msg+" "+url});return;}
    }catch{/* */}
    try{if(navigator.share){await navigator.share({title:"Meu sabor Bentô",text:msg,url});return;}}catch{/* */}
    try{await navigator.clipboard.writeText(msg+" "+url);alert("Texto copiado! Cole no seu story ou conversa.");}catch{alert(msg+" "+url);}
  }
  return(
    <Folha rotulo="Quiz: qual é o seu Bentô" titulo={done?"Seu Bentô ideal":"Qual é o seu Bentô?"} apoio={done?null:`Pergunta ${step+1} de ${QUIZ.length}`} cor={done?"is-pist":["is-ambar","is-ceu","is-rosa"][step%3]} onClose={onClose}>
        {!done&&<div style={{height:3,background:T.bgWarm}}><div style={{height:"100%",background:T.pistacheDark,width:`${((step+1)/QUIZ.length)*100}%`,transition:"width .4s ease"}}/></div>}
        <div style={{padding:22}}>
          {!done?(
            <>
              <p className="fb" style={{fontSize:15,color:T.ink,marginBottom:18,lineHeight:1.4}}>{QUIZ[step].q}</p>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
                {QUIZ[step].opts.map(o=>(
                  <button key={o.val} onClick={()=>pick(o.val)} className="hl fb"
                    style={{padding:"13px 11px",background:T.bg,border:`1px solid ${T.border}`,borderRadius:10,textAlign:"left",display:"flex",alignItems:"center",gap:10}}>
                                        <span style={{fontSize:14,color:T.ink,lineHeight:1.3}}>{o.label}</span>
                  </button>
                ))}
              </div>
            </>
          ):result&&(
            <div className="fade">
              <div style={{display:"flex",justifyContent:"center",marginBottom:10}}><ProductArt product={result} size={150}/></div>
              <div className="fd" style={{fontSize:26,color:T.ink,textAlign:"center",letterSpacing:"-0.01em"}}>{result.name}</div>
              <div className="fb" style={{fontSize:14,color:T.inkSoft,textAlign:"center",marginTop:6,lineHeight:1.5}}>{result.description}</div>
              <div className="hd" style={{margin:"14px 0"}}/>
              {semTabela(result)?<p className="fb" style={{fontSize:14,color:T.inkSoft,textAlign:"center",margin:"0 0 18px"}}>{TABELA_EM_REVISAO}.</p>:<div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,marginBottom:18}}>
                {[{l:"kcal",v:result.nutrition.kcal},{l:"proteína",v:`${br(result.nutrition.protein)} g`,g:true},{l:"açúc. adic.",v:`${br(result.nutrition.addedSugars)} g`}].map(s=>(
                  <div key={s.l} style={{textAlign:"center",background:T.bg,borderRadius:20,padding:"10px 6px"}}>
                    <div className="fm" style={{fontSize:13,color:T.inkSoft}}>{s.l}</div>
                    <div className="fd" style={{fontSize:20,color:s.g?T.pistacheDark:T.ink,fontWeight:500,marginTop:2}}>{s.v}</div>
                  </div>
                ))}
              </div>}
              {/* Recompensa por concluir o quiz — fecha o loop e leva à loja (texto editável) */}
              <div style={{border:"1px solid transparent",background:"#F6E7C6",borderRadius:20,padding:"12px 14px",marginBottom:12,textAlign:"center"}}>
                <div className="fm" style={{fontSize:13,color:"#6B3C12",marginBottom:4}}>Recompensa do quiz</div>
                <div className="fb" style={{fontSize:14,color:T.ink,lineHeight:1.45}}>Mostre esta tela na loja e ganhe um <strong>Bentôlé Baby</strong> de cortesia.</div>
                <div className="fb" style={{fontSize:13,color:T.inkSoft,marginTop:3}}>1 por pessoa · consumo no local</div>
              </div>
              <button onClick={()=>{onClose();onResult(result.id);}} style={{width:"100%",padding:"13px 0",background:T.pistacheDark,color:T.surface,border:"none",borderRadius:999,fontSize:15,fontFamily:"'DM Sans',sans-serif",fontWeight:500}}>Ver ficha completa</button>
              <button onClick={compartilharQuiz} className="fb" style={{width:"100%",marginTop:8,padding:"12px 0",background:"transparent",color:T.pistacheDark,border:`1px solid ${T.pistacheDark}`,borderRadius:999,fontSize:15,fontWeight:600,cursor:"pointer"}}>Compartilhar meu sabor</button>
              {onDelivery&&<button onClick={()=>tk("Conversão · Pedido próprio · Quiz",onDelivery)} className="fb" style={{width:"100%",marginTop:8,padding:"12px 0",background:T.pistacheDark,color:"#fff",border:"none",borderRadius:999,fontSize:15,fontWeight:600,cursor:"pointer",opacity:.94}}>Pedir agora</button>}
              <button onClick={()=>{setStep(0);setAns([]);setDone(false);setResult(null);}} style={{width:"100%",marginTop:8,padding:"10px 0",background:"transparent",color:T.inkSoft,border:`1px solid ${T.border}`,borderRadius:999,fontSize:14,fontFamily:"'DM Sans',sans-serif"}}>Refazer quiz</button>
            </div>
          )}
        </div>
    </Folha>
  );
}

/* ========== CLUBE BENTÔ (hub de gamificação: missões, conquistas, recompensas) ========== */

export function ClubeBento({onClose,quiz,badgeList,albumCount,missions,onMerged}){
  useModal(onClose);
  const earned=badgeList.filter(b=>b.earned).length;
  const nivel=earned>=5?"Cliente Ouro":earned>=3?"Prata":earned>=1?"Bronze":"Boas-vindas";
  const quizProd=quiz?PRODUCTS.find(p=>p.id===quiz.id):null;
  const sec={fontSize:13,color:T.pistacheDark,margin:"16px 0 10px"};
  // Conta na nuvem (Degrau 2): telefone + sync + resgates + indicações.
  const[fone,setFone]=useState(()=>{try{return localStorage.getItem("bento:phone")||"";}catch{return "";}});
  const[foneInput,setFoneInput]=useState("");
  const[consent,setConsent]=useState(false);
  const[busy,setBusy]=useState(false);
  const[erro,setErro]=useState("");
  const[srv,setSrv]=useState(null); // {ref,ind,codes}
  const conectado=fone.replace(/\D/g,"").length>=10;
  const localState=()=>{
    let album=[],fichas=0,favs=[];
    try{album=JSON.parse(localStorage.getItem("bento:album")||"[]");}catch{/* */}
    try{fichas=Number(localStorage.getItem("bento:fichas"))||0;}catch{/* */}
    try{favs=JSON.parse(localStorage.getItem("bento:favs")||"[]");}catch{/* */}
    return {badges:badgeList.filter(b=>b.earned).map(b=>b.id),album,fichas,favs,quiz:quiz||null};
  };
  async function syncNow(ph){
    setBusy(true);setErro("");
    try{
      const r=await fetch("/api/clube",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"sync",phone:ph,consent:true,state:localState()})});
      const j=await r.json();
      if(j&&j.ok){try{localStorage.setItem("bento:phone",ph);}catch{/* */}setFone(ph);setSrv(j.state);if(onMerged)onMerged(j.state);}
      else setErro((j&&j.error)||"Não consegui sincronizar agora.");
    }catch{setErro("Sem conexão — tente novamente.");}
    setBusy(false);
  }
  useEffect(()=>{const ph=fone.replace(/\D/g,"");if(ph.length>=10)syncNow(ph);},[]);
  async function resgatar(reward){
    const ph=fone.replace(/\D/g,"");if(!ph)return;
    setBusy(true);setErro("");
    try{
      const r=await fetch("/api/clube",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"resgate",phone:ph,reward})});
      const j=await r.json();
      if(j&&j.ok){tk("Clube · Resgate "+reward);setSrv(s=>({...(s||{}),codes:{...((s&&s.codes)||{}),[reward]:j.code}}));}
      else setErro((j&&j.error)||"Não consegui gerar o código.");
    }catch{setErro("Sem conexão — tente novamente.");}
    setBusy(false);
  }
  const codes=(srv&&srv.codes)||{};
  const ind=Math.max(0,Number(srv&&srv.ind)||0);
  const refLink=srv&&srv.ref?`https://bentogelateria.com/?amigo=${srv.ref}`:null;
  async function copiarLink(){
    if(!refLink)return;
    tk("Clube · Compartilhar indicação");
    const msg=`Descubra seu sabor Bentô ideal (e me ajude a ganhar um brinde): ${refLink}`;
    try{if(navigator.share){await navigator.share({title:"Clube Bentô",text:msg});return;}}catch{/* */}
    try{await navigator.clipboard.writeText(msg);alert("Link copiado! Envie para seus amigos.");}catch{alert(refLink);}
  }
  const CodePill=({code})=>(
    <div style={{marginTop:8,display:"flex",alignItems:"center",justifyContent:"center",gap:8,background:T.ink,borderRadius:20,padding:"10px 12px"}}>
      <span className="fm" style={{fontSize:18,color:"#F2E7C8",fontWeight:700}}>{code}</span>
      <span className="fb" style={{fontSize:13,color:"#B9BBA6"}}>apresente na loja · 1 uso</span>
    </div>
  );
  const ResgateBtn=({reward})=>conectado?(codes[reward]?<CodePill code={codes[reward]}/>:(
    <button onClick={()=>resgatar(reward)} disabled={busy} className="fm" style={{marginTop:8,fontSize:13,background:T.pistacheDark,color:"#fff",border:"none",borderRadius:999,padding:"9px 15px",cursor:busy?"wait":"pointer"}}>{busy?"Gerando…":"Gerar código de resgate"}</button>
  )):(
    <div className="fb" style={{fontSize:13,color:T.inkSoft,marginTop:6}}>Conecte seu WhatsApp abaixo para gerar o código de resgate.</div>
  );
  return(
    <Folha titulo="Clube Bentô" apoio="Missões, conquistas e recompensas." cor="is-ambar" onClose={onClose}>
        <div style={{padding:"14px 22px 22px"}}>

          {/* Nível */}
          <div style={{display:"flex",alignItems:"center",gap:12,background:T.bgWarm,border:`1px solid ${T.border}`,borderRadius:20,padding:"12px 14px"}}>
            <div style={{flex:1,minWidth:0}}>
              <div className="fm" style={{fontSize:13,color:T.inkSoft}}>Seu nível</div>
              <div className="fd" style={{fontSize:19,color:T.ink,marginTop:2}}>{nivel}</div>
            </div>
            <div style={{flex:1}}>
              <div style={{height:7,background:"#E6DEC8",borderRadius:999,overflow:"hidden"}} role="progressbar" aria-valuenow={earned} aria-valuemin={0} aria-valuemax={5} aria-label={`${earned} de 5 conquistas`}>
                <div style={{height:"100%",width:`${earned*20}%`,background:T.pistacheDark,transition:"width .4s"}}/>
              </div>
              <div className="fm" style={{fontSize:13,color:T.inkSoft,marginTop:4,textAlign:"right"}}>{earned}/5 conquistas</div>
            </div>
          </div>

          {/* Conta / progresso na nuvem */}
          <div className="fm" style={sec}>Sua conta</div>
          {conectado?(
            <div style={{background:T.realce,border:"1px solid transparent",borderRadius:20,padding:"11px 14px",display:"flex",alignItems:"center",gap:10}}>
              <div style={{flex:1,minWidth:0}}>
                <div className="fb" style={{fontSize:14,color:T.ink}}>Conectado · <strong>{fone.replace(/^(\d{2})(\d{4,5})(\d{4})$/,"($1) $2-$3")}</strong></div>
                <div className="fb" style={{fontSize:13,color:T.inkSoft,marginTop:2}}>{busy?"Sincronizando…":"Progresso salvo na nuvem — vale em qualquer aparelho."}</div>
              </div>
              <button onClick={()=>{try{localStorage.removeItem("bento:phone");}catch{/* */}setFone("");setSrv(null);}} className="fm" style={{fontSize:13,background:"transparent",color:T.inkSoft,border:`1px solid ${T.border}`,borderRadius:999,padding:"6px 11px",cursor:"pointer"}}>Sair</button>
            </div>
          ):(
            <div style={{border:`1px solid ${T.border}`,borderRadius:20,padding:"12px 14px"}}>
              <div className="fb" style={{fontSize:14,color:T.inkSoft,lineHeight:1.45}}>Salve seu progresso com o seu WhatsApp — vale em qualquer aparelho e libera os <strong style={{color:T.ink}}>códigos de resgate</strong> e o <strong style={{color:T.ink}}>indique-e-ganhe</strong>.</div>
              <input value={foneInput} onChange={e=>setFoneInput(e.target.value)} placeholder="(27) 99999-9999" inputMode="tel" aria-label="Seu WhatsApp com DDD" className="fb" style={{width:"100%",marginTop:10,padding:"11px 12px",borderRadius:10,border:`1px solid ${T.border}`,background:T.bg,color:T.ink,fontSize:15,boxSizing:"border-box"}}/>
              <label style={{display:"flex",gap:8,alignItems:"flex-start",marginTop:9,cursor:"pointer"}}>
                <input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} style={{marginTop:2,accentColor:T.pistacheDark,width:15,height:15,flexShrink:0}}/>
                <span className="fb" style={{fontSize:13,color:T.inkSoft,lineHeight:1.4}}>Autorizo guardar meu progresso vinculado a este número, conforme a <a href="/?privacidade=1" target="_blank" rel="noopener noreferrer" style={{color:T.pistacheDark,textDecoration:"underline"}}>Política de Privacidade</a>.</span>
              </label>
              <button onClick={()=>{const ph=foneInput.replace(/\D/g,"");if(ph.length<10){setErro("Informe um WhatsApp válido (com DDD).");return;}if(!consent){setErro("Marque a autorização para continuar.");return;}tk("Clube · Entrar",()=>syncNow(ph));}} disabled={busy} className="fb" style={{width:"100%",marginTop:10,padding:"12px 0",background:T.pistacheDark,color:"#fff",border:"none",borderRadius:999,fontSize:15,fontWeight:600,cursor:busy?"wait":"pointer"}}>{busy?"Conectando…":"Entrar no Clube"}</button>
            </div>
          )}
          {erro&&<div className="fb" role="alert" style={{fontSize:13,color:"#A63838",marginTop:8}}>{erro}</div>}

          {/* Recompensas */}
          <div className="fm" style={sec}>Recompensas</div>
          {quizProd?(
            <div style={{border:"1px solid transparent",background:"#F6E7C6",borderRadius:20,padding:"12px 14px",marginBottom:8}}>
              <div className="fm" style={{fontSize:13,color:"#6B3C12"}}>Ativa · quiz concluído</div>
              <div className="fb" style={{fontSize:14,color:T.ink,lineHeight:1.45,marginTop:4}}>Seu sabor ideal é <strong>{quizProd.name}</strong>. Ganhe um <strong>Bentôlé Baby</strong> de cortesia na loja.</div>
              <div className="fb" style={{fontSize:13,color:T.inkSoft,marginTop:3}}>1 por pessoa · consumo no local</div>
              <ResgateBtn reward="quiz-baby"/>
            </div>
          ):(
            <div style={{border:`1px dashed ${T.border}`,borderRadius:20,padding:"12px 14px",marginBottom:8}}>
              <div className="fb" style={{fontSize:14,color:T.inkSoft,lineHeight:1.45}}>Complete o quiz do sabor e desbloqueie um <strong style={{color:T.ink}}>Bentôlé Baby</strong> de cortesia na loja.</div>
            </div>
          )}
          {albumCount>=10?(
            <div style={{border:"1px solid transparent",background:"#F6E7C6",borderRadius:20,padding:"12px 14px",marginBottom:8}}>
              <div className="fm" style={{fontSize:13,color:"#6B3C12"}}>Ativa · álbum completo</div>
              <div className="fb" style={{fontSize:14,color:T.ink,lineHeight:1.45,marginTop:4}}>Você completou o <strong>álbum da Copa</strong>! Comemore com a gente na loja.</div>
              <ResgateBtn reward="album"/>
            </div>
          ):(
            <div style={{border:`1px dashed ${T.border}`,borderRadius:20,padding:"12px 14px",marginBottom:8}}>
              <div className="fb" style={{fontSize:14,color:T.inkSoft,lineHeight:1.45}}>Álbum da Copa: <strong style={{color:T.ink}}>{albumCount}/10 figurinhas</strong> — complete para desbloquear a comemoração na loja.</div>
            </div>
          )}
          {earned>=5?(
            <div style={{border:"1px solid transparent",background:"#F6E7C6",borderRadius:20,padding:"12px 14px",marginBottom:8}}>
              <div className="fm" style={{fontSize:13,color:"#6B3C12"}}>Ativa · Cliente Ouro</div>
              <div className="fb" style={{fontSize:14,color:T.ink,lineHeight:1.45,marginTop:4}}>Você é <strong>Cliente Ouro</strong>: acesso aos <strong>lançamentos antes de todo mundo</strong> — apresente seu código para garantir a pré-estreia.</div>
              <ResgateBtn reward="ouro"/>
            </div>
          ):(
            <div style={{border:`1px dashed ${T.border}`,borderRadius:20,padding:"12px 14px",marginBottom:8}}>
              <div className="fb" style={{fontSize:14,color:T.inkSoft,lineHeight:1.45}}>Complete as <strong style={{color:T.ink}}>5 conquistas</strong> e vire <strong style={{color:T.ink}}>Cliente Ouro</strong>: acesso antecipado aos lançamentos, antes de todo mundo.</div>
            </div>
          )}
          <div className="fb" style={{fontSize:13,color:T.inkSoft,textAlign:"center",marginTop:2}}>Novas recompensas em breve — conquistas contam para o seu nível.</div>

          {/* Indique e ganhe */}
          {conectado&&refLink&&(
            <>
              <div className="fm" style={sec}>Indique e ganhe</div>
              <div style={{border:`1px solid ${T.border}`,borderRadius:20,padding:"12px 14px"}}>
                <div className="fb" style={{fontSize:14,color:T.ink,lineHeight:1.45}}>Convide amigos com o seu link: quando <strong>3 completarem o quiz</strong>, você ganha um <strong>Bentôlé</strong> de cortesia.</div>
                <div style={{display:"flex",alignItems:"center",gap:8,marginTop:10}}>
                  <div style={{flex:1,height:7,background:T.bgWarm,borderRadius:999,overflow:"hidden"}} role="progressbar" aria-valuenow={Math.min(3,ind)} aria-valuemin={0} aria-valuemax={3} aria-label={`${Math.min(3,ind)} de 3 amigos indicados`}>
                    <div style={{height:"100%",width:`${Math.min(3,ind)/3*100}%`,background:T.pistacheDark,transition:"width .4s"}}/>
                  </div>
                  <span className="fm" style={{fontSize:13,color:T.ink,fontWeight:600}}>{Math.min(3,ind)}/3 amigos</span>
                </div>
                {ind>=3?(codes["indicacao"]?<CodePill code={codes["indicacao"]}/>:(
                  <button onClick={()=>resgatar("indicacao")} disabled={busy} className="fm" style={{marginTop:10,fontSize:13,background:T.pistacheDark,color:"#fff",border:"none",borderRadius:999,padding:"9px 15px",cursor:busy?"wait":"pointer"}}>{busy?"Gerando…":"Resgatar meu Bentôlé"}</button>
                )):(
                  <button onClick={copiarLink} className="fb" style={{width:"100%",marginTop:10,padding:"11px 0",background:"transparent",color:T.pistacheDark,border:`1px solid ${T.pistacheDark}`,borderRadius:999,fontSize:14,fontWeight:600,cursor:"pointer"}}>Compartilhar meu link</button>
                )}
                <div className="fm" style={{fontSize:13,color:T.inkSoft,marginTop:8,wordBreak:"break-all",textAlign:"center"}}>{refLink}</div>
              </div>
            </>
          )}

          {/* Missões */}
          <div className="fm" style={sec}>Missões</div>
          <div>
            {missions.map(m=>(
              <div key={m.t} style={{display:"flex",alignItems:"center",gap:11,padding:"9px 0",borderBottom:`1px solid ${T.borderSoft}`}}>
                <span aria-hidden="true" style={{width:22,height:22,borderRadius:"50%",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,fontWeight:800,background:m.done?T.pistacheDark:"transparent",border:`2px solid ${m.done?T.pistacheDark:T.border}`,color:m.done?"#F2E7C8":"transparent"}}>✓</span>
                <span className="fb" style={{flex:1,fontSize:14,color:m.done?T.inkSoft:T.ink,textDecoration:m.done?"line-through":"none",lineHeight:1.3}}>{m.t}</span>
                {!m.done&&<button onClick={m.go} className="fm" style={{fontSize:13,background:"transparent",color:T.pistacheDark,border:`1px solid ${T.pistacheDark}`,borderRadius:999,padding:"6px 12px",cursor:"pointer",whiteSpace:"nowrap"}}>Ir</button>}
              </div>
            ))}
          </div>

          {/* Conquistas */}
          <div className="fm" style={sec}>Conquistas · {earned}/{badgeList.length}</div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(76px,1fr))",gap:8}}>
            {badgeList.map(b=>{const I=b.icon;return(
              <div key={b.title} title={b.desc} style={{textAlign:"center",opacity:b.earned?1:.38}}>
                <div style={{width:44,height:44,margin:"0 auto",borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",background:b.earned?T.pistacheDark:T.bgWarm,border:`2px solid ${b.earned?"#C9A24A":T.border}`,color:b.earned?"#F2E7C8":T.inkSoft}}>{I?<I size={18}/>:null}</div>
                <div className="fb" style={{fontSize:13,color:b.earned?T.ink:T.inkSoft,marginTop:5,lineHeight:1.2}}>{b.title}</div>
              </div>
            );})}
          </div>
        </div>
    </Folha>
  );
}

/* ========== MEUS FAVORITOS ========== */

export function FavoritesModal({ids,onClose,onViewProduct,onCompare,onDelivery,onToggleFav,badgeList=[]}){
  useModal(onClose);
  const favs=PRODUCTS.filter(p=>ids.includes(p.id));
  const comNumero=favs.filter(p=>!semTabela(p)), totProt=comNumero.reduce((a,p)=>a+p.nutrition.protein,0);
  const galeria=badgeList.length>0&&(
    <div style={{marginTop:16,borderTop:`1px solid ${T.borderSoft}`,paddingTop:14}}>
      <div className="fm" style={{fontSize:13,color:T.pistacheDark,marginBottom:10}}>Conquistas · {badgeList.filter(b=>b.earned).length}/{badgeList.length}</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(76px,1fr))",gap:8}}>
        {badgeList.map(b=>{const I=b.icon;return(
          <div key={b.title} title={b.desc} style={{textAlign:"center",opacity:b.earned?1:.38}}>
            <div style={{width:44,height:44,margin:"0 auto",borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",background:b.earned?T.pistacheDark:T.bgWarm,border:`2px solid ${b.earned?"#C9A24A":T.border}`,color:b.earned?"#F2E7C8":T.inkSoft}}>{I?<I size={18}/>:null}</div>
            <div className="fb" style={{fontSize:13,color:b.earned?T.ink:T.inkSoft,marginTop:5,lineHeight:1.2}}>{b.title}</div>
          </div>
        );})}
      </div>
    </div>
  );
  return(
    <Folha rotulo="Meus sabores favoritos" titulo="Meus favoritos" apoio={favs.length?`${favs.length} ${favs.length>1?"sabores guardados":"sabor guardado"}`:null} cor="is-rosa" onClose={onClose}>
        <div style={{padding:"12px 22px 22px"}}>
          {favs.length===0?(
            <div style={{textAlign:"center",padding:"26px 8px"}}>
              <Heart size={34} style={{color:T.border}}/>
              <div className="fd" style={{fontSize:19,color:T.ink,marginTop:10}}>Sua coleção está vazia</div>
              <div className="fb" style={{fontSize:14,color:T.inkSoft,marginTop:6,lineHeight:1.5}}>Toque no coração nas fichas dos sabores para guardar seus favoritos aqui.</div>
              {galeria}
            </div>
          ):(
            <>
              {favs.map(p=>(
                <div key={p.id} style={{display:"flex",alignItems:"center",gap:12,padding:"10px 0",borderBottom:`1px solid ${T.borderSoft}`}}>
                  <button onClick={()=>onViewProduct(p.id)} aria-label={`Ver ficha de ${p.name}`} style={{background:"none",border:"none",padding:0,cursor:"pointer",lineHeight:0}}><ProductArt product={p} size={54}/></button>
                  <button onClick={()=>onViewProduct(p.id)} style={{flex:1,minWidth:0,background:"none",border:"none",padding:0,textAlign:"left",cursor:"pointer"}}>
                    <div className="fd" style={{fontSize:16,color:T.ink,lineHeight:1.15}}>{p.name}</div>
                    <div className="fm" style={{fontSize:13,color:T.inkSoft,marginTop:2}}>{semTabela(p)?TABELA_EM_REVISAO:`${br(p.nutrition.kcal)} kcal, ${br(p.nutrition.protein)} g de proteína`}</div>
                  </button>
                  <button onClick={()=>onToggleFav(p.id)} aria-label={`Remover ${p.name} dos favoritos`} style={{background:"none",border:"none",cursor:"pointer",padding:6,lineHeight:0}}><Heart size={17} fill={T.pistacheDark} style={{color:T.pistacheDark}}/></button>
                </div>
              ))}
              <div className="fb" style={{fontSize:13,color:T.inkSoft,margin:"12px 0 14px",textAlign:"center"}}>{comNumero.length>0&&<>Sua coleção soma <strong style={{color:T.pistacheDark}}>{br(Math.round(totProt*10)/10)} g de proteína</strong>{comNumero.length<favs.length?", sem contar o sabor com a tabela em revisão":""}.</>}</div>
              {favs.length>=2&&<button onClick={()=>{tk("Favoritos · Comparar",()=>onCompare(favs.slice(0,3).map(p=>p.id)));}} className="fb" style={{width:"100%",padding:"12px 0",background:T.pistacheDark,color:"#fff",border:"none",borderRadius:999,fontSize:15,fontWeight:600,cursor:"pointer"}}>Comparar meus favoritos{favs.length>3?" (3 primeiros)":""}</button>}
              <button onClick={()=>tk("Conversão · Pedido próprio · Favoritos",onDelivery)} className="fb" style={{width:"100%",marginTop:8,padding:"12px 0",background:"transparent",color:T.pistacheDark,border:`1px solid ${T.pistacheDark}`,borderRadius:999,fontSize:15,fontWeight:600,cursor:"pointer"}}>Pedir agora</button>
              {galeria}
            </>
          )}
        </div>
    </Folha>
  );
}

/* ========== COMPARE ========== */

export function CompareModal({ids,onClose,onViewProduct}){
  useModal(onClose);
  const products=ids.map(id=>PRODUCTS.find(p=>p.id===id)).filter(Boolean);
  if(products.length<2)return(
    <Folha rotulo="Comparar sabores" titulo="Escolha 2 ou 3 sabores" cor="is-ceu" largura={420} onClose={onClose}>
      <div className="c-corpo">
        <p style={{margin:0,fontSize:16,lineHeight:1.5}}>Toque na balança dos cartões para montar a comparação lado a lado.</p>
        <button onClick={onClose} className="c-btn c-btn-tinta c-largo" style={{marginTop:20}}>Escolher sabores</button>
      </div>
    </Folha>
  );
  const fields=[{k:"kcal",l:"Energia (kcal)"},{k:"protein",l:"Proteínas (g)",hi:true},{k:"carbs",l:"Carboidratos (g)"},{k:"sugars",l:"Açúcares totais (g)"},{k:"addedSugars",l:"Açúc. adicionados (g)"},{k:"fat",l:"Gorduras totais (g)"},{k:"fiber",l:"Fibra alimentar (g)"},{k:"sodium",l:"Sódio (mg)"}];
  const comNumero=products.filter(p=>!semTabela(p));
  // Com um sabor só à mostra não há "melhor valor" para marcar.
  const best=(k)=>{const vs=comNumero.map(p=>p.nutrition[k]);if(vs.length<2)return null;return(k==="protein"||k==="fiber")?Math.max(...vs):Math.min(...vs);};
  return(
    <Folha rotulo="Comparar sabores" titulo="Lado a lado" apoio="Valores por porção." cor="is-ceu" largura={720} onClose={onClose}>
        <div style={{overflowX:"auto"}}>
          <table style={{width:"100%",borderCollapse:"collapse"}}>
            <thead>
              <tr>
                <th className="cmp-first" style={{padding:"14px 18px",textAlign:"left",borderBottom:`1px solid ${T.border}`,minWidth:120}}><span className="fm" style={{fontSize:13,color:T.inkSoft}}>Nutriente</span></th>
                {products.map(p=>(
                  <th key={p.id} style={{padding:"14px 18px",textAlign:"center",background:T.bg,borderBottom:`1px solid ${T.border}`,minWidth:140}}>
                    <div style={{display:"flex",justifyContent:"center",marginBottom:6}}><ProductArt product={p} size={64}/></div>
                    <div className="fd" style={{fontSize:15,color:T.ink,lineHeight:1.2}}>{p.name}</div>
                    <div className="fm" style={{fontSize:13,color:T.inkSoft,marginTop:2}}>{p.category==="gelato"?"Gelato":"Bentôlé"} · {p.portionLabel}</div>
                    <button onClick={()=>{onClose();onViewProduct(p.id);}} className="c-btn c-btn-vazado" style={{marginTop:8,minHeight:44,padding:"0 16px",fontSize:14}}>Ver ficha</button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {fields.map((f,i)=>{
                const b=best(f.k);
                return(<tr key={f.k} style={{background:i%2===0?T.surface:T.bg}}>
                  <td className="fb cmp-first" style={{padding:"12px 18px",fontSize:14,color:f.hi?T.ink:T.inkSoft,fontWeight:f.hi?500:400,borderBottom:`1px solid ${T.borderSoft}`}}>{f.l}</td>
                  {products.map(p=>{const oculto=semTabela(p),v=p.nutrition[f.k],iB=!oculto&&v===b;return(
                    <td key={p.id} style={{padding:"12px 18px",textAlign:"center",borderBottom:`1px solid ${T.borderSoft}`}}>
                      <span className="fm" style={oculto?{fontSize:13,color:T.inkSoft}:{fontSize:15,fontWeight:500,color:iB?T.pistacheDark:T.ink}}>{oculto?"Em revisão":br(v)}</span>
                      {iB&&<span style={{marginLeft:4,fontSize:13}} aria-label="melhor valor">✓</span>}
                    </td>
                  );})}
                </tr>);
              })}
              {[{l:"Glúten",k:"gluten"},{l:"Lactose",k:"lactose"}].map(f=>(
                <tr key={f.k} style={{background:T.bgWarm}}>
                  <td className="fb cmp-first" style={{padding:"12px 18px",fontSize:14,color:T.inkSoft,background:T.bgWarm}}>{f.l}</td>
                  {products.map(p=><td key={p.id} style={{padding:"12px 18px",textAlign:"center"}}><span className="fm" style={{fontSize:13,color:p.flags[f.k]?"#7A5320":T.pistacheDark}}>{f.k==="gluten"&&glutenAConfirmar(p)?"A confirmar":p.flags[f.k]?"Contém":"Não contém"}</span></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{padding:"10px 22px",background:T.bgWarm,borderTop:`1px solid ${T.border}`}}>
          <span className="fm" style={{fontSize:13,color:T.inkSoft}}>✓ = melhor valor na comparação para esse nutriente</span>
        </div>
    </Folha>
  );
}

/* ========== PÁGINA PARCERIA / REVENDA ========== */

const PARC_PILARES=[
  {t:"Premium",d:"Estética sofisticada e percepção de valor superior ao congelado comum."},
  {t:"Proteico",d:"Comunicação direta com o público fitness, wellness e consumidores de suplementos."},
  {t:"Impulso",d:"Formato prático para consumo imediato e venda adicional no checkout."},
];

const PARC_PUBLICOS=["Lojas de suplementos","Empórios naturais","Academias","Studios de treino","Restaurantes saudáveis","Cafeterias premium","Mercados de alto padrão","Clínicas de estética","Espaços fitness & wellness"];

const PARC_PRODUTOS=[
  {n:"Picolé Bistrô",papel:"Entrada premium e impulso. O produto que faz o freezer girar.",badge:"Maior giro",img:"/portfolio/heros/pistache-choco-branco.jpg",pos:"center 30%"},
  {n:"Picolé Mega",papel:"Indulgência proteica de ticket alto e alto valor percebido.",badge:"Ticket maior",img:"/portfolio/heros/snickers.jpg",pos:"center 28%"},
  {n:"Gelato 140 ml",papel:"O potinho gourmet — a maior margem da linha para o parceiro.",badge:"Até 50% de margem",img:"/portfolio/potes-140.jpg",pos:"center 38%"},
];

const PARC_MODELOS=[
  {t:"Compra avulsa",d:"Para testar a aceitação sem compromisso mensal. Reposição conforme a demanda.",tag:"Flexível"},
  {t:"Compra recorrente",d:"Para parceiros com giro previsível e freezer próprio. Calendário de reposição.",tag:"Recorrência"},
  {t:"Freezer Bentô",d:"Equipamento personalizado no ponto, com exposição exclusiva da marca.",tag:"Mais margem"},
  {t:"Parceiro estratégico",d:"Alto volume, alto fluxo ou operação regional. Condição máxima em mix selecionado.",tag:"Top"},
];

const PARC_PASSOS=[
  {t:"Avaliação do ponto",d:"Perfil do público, fluxo, localização e estrutura."},
  {t:"Escolha do modelo",d:"Avulsa, recorrente, freezer Bentô ou parceiro estratégico."},
  {t:"Definição do mix",d:"Picolés Bistrô, Mega e gelatos 140 ml em sabores selecionados."},
  {t:"Condição comercial",d:"Margem definida conforme volume, recorrência e compromisso."},
  {t:"Início da operação",d:"Exposição, reposição e acompanhamento de giro."},
];

export function SejaParceiro({onClose,onForm}){
  useModal(onClose);
  const raiz=useRef(null); usePrendeFoco(raiz);
  useEffect(()=>{raiz.current?.focus({preventScroll:true});},[]);
  const wa="https://wa.me/"+WHATS_REVENDA+"?text="+encodeURIComponent("Olá! Tenho interesse em revender a Bentô no meu ponto.");
  return(
    <div ref={raiz} tabIndex={-1} className="c-campos fade" role="dialog" aria-modal="true" aria-label="Seja um parceiro Bentô" style={{position:"fixed",inset:0,zIndex:200,overflow:"auto",outline:"none"}}>
      <button onClick={onClose} aria-label="Fechar" className="c-x c-fecha-fixo"><X size={20} strokeWidth={1.8}/></button>

      <section className="c-faixa n-cor is-pist">
        <div className="c-dupla">
          <div>
            <h1 className="c-h1">Tenha a Bentô no seu ponto</h1>
            <p className="c-lead" style={{marginTop:24}}>Picolé proteico e gelato em potinho para lojas, academias, empórios e cafeterias. Programa de revenda com margens de 30% a 50%.</p>
            <div className="c-botoes">
              <button onClick={onForm} className="c-btn c-btn-tinta">Quero ser parceiro</button>
              <a href={wa} target="_blank" rel="noreferrer" className="c-btn c-btn-vazado">Falar no WhatsApp</a>
              <a href="/franqueados" target="_blank" rel="noopener" onClick={()=>tk("Parceria · Site de franquias · Topo")} className="c-btn c-btn-vazado">Quero uma franquia</a>
              <a href="/?portfolio=1" target="_blank" rel="noreferrer" onClick={()=>tk("Parceria · Portfólio")} className="c-btn c-btn-vazado">Ver portfólio</a>
            </div>
          </div>
          <img src="/parceria/freezer.jpg" alt="Freezer Bentô personalizado em um ponto de venda" width={900} height={900} className="c-foto" onError={onImgErr}/>
        </div>
      </section>

      <section className="c-faixa n-cor is-papel">
        <div>
          <h2 className="c-h2" style={{maxWidth:"14em"}}>Uma nova categoria de consumo por impulso</h2>
          <p className="c-lead" style={{marginTop:20}}>O freezer vira um ponto de desejo dentro da loja: traz gente, diferencia e aumenta o ticket médio, sem cozinha nem operação complexa.</p>
          <ul className="c-lista c-trio">{PARC_PILARES.map(p=><li key={p.t}><h3 className="c-item">{p.t}</h3><p>{p.d}</p></li>)}</ul>
        </div>
      </section>

      <section className="c-faixa n-cor is-rosa">
        <div>
          <h2 className="c-h2" style={{maxWidth:"14em"}}>Margens de 30% a 50%</h2>
          <p className="c-lead" style={{marginTop:20}}>Você mantém o preço final sugerido e a percepção do produto. As condições exatas saem depois de avaliarmos o seu ponto.</p>
          <ul className="c-lista c-trio">
            {PARC_PRODUTOS.map(p=>(
              <li key={p.n} style={{border:0,padding:0}}>
                <img src={p.img} alt="" style={{display:"block",width:"100%",aspectRatio:"4 / 3",objectFit:"cover",objectPosition:p.pos||"center",borderRadius:26,marginBottom:18}} onError={onImgErr}/>
                <h3 className="c-item">{p.n}</h3><p>{p.papel}</p>
                <span className="c-chip" style={{marginTop:14}}>{p.badge}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="c-faixa n-cor is-papel">
        <div>
          <h2 className="c-h2" style={{maxWidth:"14em"}}>Quanto maior o compromisso, melhor a margem</h2>
          <ul className="c-lista c-trio">{PARC_MODELOS.map(m=><li key={m.t}><h3 className="c-item">{m.t}</h3><p>{m.d}</p><span className="c-chip" style={{marginTop:14}}>{m.tag}</span></li>)}</ul>
          <h2 className="c-h2" style={{fontSize:"clamp(28px,3vw,40px)",marginTop:"clamp(56px,7vw,88px)"}}>Para quem é</h2>
          <p className="c-lead" style={{marginTop:16,maxWidth:"60ch"}}>{PARC_PUBLICOS.join(", ")}.</p>
        </div>
      </section>

      <section className="c-faixa n-cor is-ambar">
        <div>
          <h2 className="c-h2">Cinco passos para começar</h2>
          <ol className="c-lista" style={{marginTop:36}}>
            {PARC_PASSOS.map((s,i)=>(
              <li key={s.t} style={{display:"grid",gridTemplateColumns:"56px minmax(0,1fr)",gap:12,padding:"20px 0",borderTop:"1px solid var(--vt-fio)"}}>
                <span className="c-item" aria-hidden="true">{i+1}</span>
                <div><h3 className="c-item">{s.t}</h3><p>{s.d}</p></div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="c-faixa n-cor is-verde">
        <div className="c-dupla">
          <div>
            <h2 className="c-h2">Prefere uma loja sua?</h2>
            <p className="c-lead" style={{marginTop:20}}>A franquia tem site próprio, com o modelo completo, os números e o processo de seleção. No vídeo, o quiosque em shopping, o de aeroporto e a loja conceito.</p>
            <div className="c-botoes"><a href="/franqueados" target="_blank" rel="noopener" onClick={()=>tk("Parceria · Site de franquias")} className="c-btn c-btn-tinta">Conhecer a franquia</a></div>
          </div>
          <video src="/franquias/programa-franquias.mp4" poster="/franquias/programa-franquias-poster.jpg" controls loop muted autoPlay playsInline preload="metadata" className="c-foto" style={{maxWidth:360,margin:"0 auto"}}/>
        </div>
      </section>

      <section className="c-faixa n-cor is-aperol">
        <div>
          <h2 className="c-h2">Vamos conversar?</h2>
          <p className="c-lead" style={{marginTop:20}}>Conte sobre o seu ponto e a sua região. Avaliamos o perfil e montamos a melhor condição para você.</p>
          <div className="c-botoes">
            <button onClick={onForm} className="c-btn c-btn-tinta">Preencher meus dados</button>
            <a href={wa} target="_blank" rel="noreferrer" className="c-btn c-btn-vazado">Falar no WhatsApp</a>
          </div>
          <p style={{margin:"28px 0 0",fontSize:16,lineHeight:1.5}}>WhatsApp (27) 99915-9995. Instagram @bentogelateria. Vitória-ES. Para abrir uma franquia, o caminho é <a href="/franqueados" target="_blank" rel="noopener" onClick={()=>tk("Parceria · Site de franquias · Rodapé")} style={{color:"inherit",fontWeight:600}}>bentogelateria.com/franqueados</a>.</p>
        </div>
      </section>
    </div>
  );
}

/* ========== EVENTOS ========== */

// As regras de preço e formato (EV_*, calcEvento) moram em ./eventos-regras.js,
// para que a IA e o teste usem exatamente o mesmo cálculo que esta tela.

const fmtBRL=v=>v.toLocaleString("pt-BR",{style:"currency",currency:"BRL",maximumFractionDigits:0});

// Geocodificação do local — agora é uma chamada à NOSSA API (`api/geo.js`).
//
// POR QUE SAIU DAQUI: este código falava direto com o Nominatim
// (OpenStreetMap) do navegador do cliente. O Nominatim recusa tráfego de
// aplicação — exige User-Agent que identifique o app (o navegador manda o dele)
// e limita a 1 requisição por segundo por IP. Medido contra o serviço real:
// HTTP 403 em todas as tentativas, e 429 já na segunda. O catch engolia o erro
// em silêncio, e a tela dizia só "Logística: a confirmar". Era exatamente a
// reclamação — "o cliente não consegue calcular a logística".
//
// A regra de negócio (teto de distância, bloqueio fora do ES, desempate de
// homônimo) mora agora no servidor, com cache no Redis. Aqui ficou só o
// transporte e um cache de sessão para não repetir a mesma busca.
async function evGeocode(text){
  const base=(text||"").trim();
  if(!base) return{ok:false};
  try{const c=sessionStorage.getItem("bento:geo:"+base.toLowerCase());if(c)return JSON.parse(c);}catch{}
  let res={ok:false};
  try{
    const r=await fetch("/api/geo?q="+encodeURIComponent(base),{signal:AbortSignal.timeout(12000)});
    if(r.ok) res=await r.json();
  }catch{ /* rede ruim: segue como "não localizei", que NÃO bloqueia o orçamento */ }
  // Só guarda resposta conclusiva. "Não localizei" não é guardado: seria prender
  // um endereço mal digitado mesmo depois de a pessoa corrigir.
  if(res.ok||res.fora||res.ambiguo){ try{sessionStorage.setItem("bento:geo:"+base.toLowerCase(),JSON.stringify(res));}catch{} }
  return res;
}

// convidadosInicial: quem chega pela IA do site já disse quantas pessoas vêm —
// o orçamento abre com esse número em vez do padrão de 150. Fora da faixa do
// orçamento online (abaixo do mínimo), vale o padrão: abaixo disso é WhatsApp.
export function EventosModal({onClose,convidadosInicial}){
  useModal(onClose);
  const raizModal=useRef(null);
  // Foco entra no modal ao abrir e volta ao botão que o abriu ao fechar: só
  // prender o Tab deixava o leitor de tela no controle escondido atrás.
  useEffect(()=>{
    const antes=document.activeElement;
    try{raizModal.current&&raizModal.current.focus({preventScroll:true});}catch{/* */}
    return()=>{try{antes&&typeof antes.focus==="function"&&antes.focus({preventScroll:true});}catch{/* */}};
  },[]);
  useSemFlutuantes();
  const[step,setStep]=useState(1);
  const[ev,setEv]=useState(()=>{
    const n=Math.round(Number(convidadosInicial));
    const n0=Number.isFinite(n)&&n>=EV_MIN&&n<=5000?n:150;
    return {data:"",hora:"",local:"",convidados:n0,tipo:"Mix (gelatos + picolés)",pers:[],formato:EV_SUGERE(n0)};
  });
  const[cad,setCad]=useState({nome:"",doc:"",email:"",zap:"",empresa:"",obs:"",consent:false});
  // Sabores escolhidos no passo 3: {gelatos,picoles,origem:"regra"|"ia"|"cliente"|"equipe",motivo}.
  const[escolha,setEscolha]=useState(null);
  // O que a pessoa conta no passo de sabores (alergia, idade das crianças) vai
  // para as observações do orçamento — é dali que WhatsApp, lead e contrato leem.
  // Sem isto, um "convidado alérgico a amendoim" sumia no passo seguinte.
  const[notasSabores,setNotasSabores]=useState("");
  // Guarda o que foi copiado da última vez: voltar ao passo 3 e corrigir (ou
  // apagar) a nota troca esse texto nas observações, em vez de somar — senão o
  // "alérgico a amendoim" corrigido seguia junto com a correção para o contrato.
  const notaCopiada=useRef("");
  const levarNotas=()=>{
    const n=notasSabores.trim(),antes=notaCopiada.current;
    notaCopiada.current=n;
    setCad(c=>{
      let obs=c.obs;
      if(antes&&obs.includes(antes)) obs=n?obs.replace(antes,n):obs.replace(obs.includes("\n"+antes)?"\n"+antes:obs.includes(antes+"\n")?antes+"\n":antes,"");
      else if(n&&!obs.includes(n)) obs=obs.trim()?obs.trim()+"\n"+n:n;
      return obs===c.obs?c:{...c,obs};
    });
  };
  const iaAtiva=useIAAtiva();
  const setE=(k,v)=>setEv(f=>({...f,[k]:v}));
  // Mudar o número de convidados pode deixar o formato escolhido fora da faixa
  // (120 pessoas não cabem na caixa térmica). Em vez de deixar a tela num estado
  // impossível, o formato acompanha — e a pessoa pode trocar de novo se quiser.
  const setConvidados=(v)=>setEv(f=>{
    const n=v===""?"":Number(v);
    const cabe=EV_CABE(EV_FMT(f.formato),Number(n)||0);
    const formato=cabe?f.formato:EV_SUGERE(Number(n)||0);
    // Personalização de estrutura que não existe no formato novo sai junto.
    const validas=EV_PERS_DE(formato);
    return{...f,convidados:n,formato,pers:f.pers.filter(x=>validas.includes(x))};
  });
  const setFormato=(id)=>setEv(f=>{
    const validas=EV_PERS_DE(id);
    return{...f,formato:id,pers:f.pers.filter(x=>validas.includes(x))};
  });
  const setC=(k,v)=>setCad(f=>({...f,[k]:v}));
  const togglePers=p=>setE("pers",ev.pers.includes(p)?ev.pers.filter(x=>x!==p):[...ev.pers,p]);
  const[geo,setGeo]=useState(null);   // {ok,km,loja} após geocodificar o local
  const[busy,setBusy]=useState(false);
  const[conflict,setConflict]=useState(false);   // data já reservada → aviso suave
  const q=calcEvento(ev.convidados,ev.tipo,ev.pers,geo&&geo.ok?geo.km:null,ev.formato);
  const fmt=EV_FMT(ev.formato);
  const nConv=Number(ev.convidados)||0;
  const limites=limiteSabores(nConv,ev.tipo,ev.formato);
  const saboresOk=!!escolha&&(escolha.origem==="equipe"||validarEscolhaSabores(escolha,limites).ok);
  // Texto dos sabores para WhatsApp, lead e contrato. Só existe depois do passo
  // 3 — antes disso o cliente ainda não escolheu, e "a Bentô escolhe" seria falso.
  const txtSabores=(qq)=>!escolha?null:escolha.origem==="equipe"?`a Bentô escolhe (até ${qq.sabores})`:resumoSabores(escolha);
  const zapOk=cad.zap.replace(/\D/g,"").length>=10;
  // Captura do lead no nosso banco (não perder contato mesmo sem enviar o WhatsApp)
  const postLead=(payload)=>{try{fetch("/api/lead",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),keepalive:true}).catch(()=>{});}catch{}};
  // Monta o orçamento completo + link interno (?contrato=) que a ContratoPage renderiza como PDF
  const mkPayload=(qq,gg)=>({nome:cad.nome.trim(),doc:cad.doc.trim(),email:cad.email.trim(),zap:cad.zap.trim(),empresa:cad.empresa.trim(),
    data:ev.data?ev.data.split("-").reverse().join("/"):"",hora:ev.hora,local:ev.local.trim(),convidados:nConv,tipo:ev.tipo,
    sabores:qq.sabores,rend:qq.rend,promotoras:qq.promotoras,pers:ev.pers,persAC:qq.persACombinar,
    formato:qq.formato,formatoNome:qq.formatoNome,preco:qq.preco,servico:qq.servico,
    base:qq.base,logistica:qq.logistica,km:gg&&gg.ok?gg.km:null,loja:gg&&gg.ok?gg.loja:null,
    potinhos:qq.potinhos,carrinho:qq.carrinho,total:qq.total,obs:cad.obs.trim(),
    ...(txtSabores(qq)?{saboresEscolha:txtSabores(qq)}:{})});
  const mkLink=(p)=>"https://bentogelateria.com/?contrato="+btoa(unescape(encodeURIComponent(JSON.stringify(p)))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
  // Campos do orçamento a guardar junto do lead (para abrir o PDF completo no painel)
  const orcFields=(qq,gg,link)=>({link,sabores:qq.sabores,rend:qq.rend,promotoras:qq.promotoras,base:qq.base,logistica:qq.logistica,potinhos:qq.potinhos,carrinho:qq.carrinho,pers:ev.pers,formato:qq.formatoNome,preco:qq.preco});
  const verOrcamento=async()=>{
    setBusy(true);
    const g=await evGeocode(ev.local);
    setGeo(g);
    setBusy(false);
    // FORA DO ES BLOQUEIA: não sai orçamento. Decisão do dono, e o site respeita
    // sem meio-termo — nada de mostrar preço para quem não vamos atender.
    //
    // O contato, porém, é GUARDADO. São duas coisas diferentes: recusar o
    // orçamento é regra de negócio; jogar fora o telefone de quem procurou é
    // desperdício. Antes o `return` vinha antes do postLead e as duas
    // aconteciam juntas, sem ninguém ter decidido a segunda.
    const fora=!!(g&&g.fora);
    if(fora){
      tk("Lead · Fora do ES (bloqueado)");
      postLead({stage:"fora-do-es",phone:cad.zap.trim(),nome:cad.nome.trim(),data:ev.data,hora:ev.hora,
                local:ev.local.trim(),convidados:nConv,tipo:ev.tipo,
                km:g.km!=null?g.km:null,fora:true,uf:g.uf||""});
      return;
    }
    const q2=calcEvento(ev.convidados,ev.tipo,ev.pers,g&&g.ok?g.km:null,ev.formato);
    const link2=mkLink(mkPayload(q2,g));
    tk(fora?"Lead · Orçamento gerado (fora do ES)":"Lead · Orçamento gerado");
    postLead({stage:"orçamento",phone:cad.zap.trim(),nome:cad.nome.trim(),data:ev.data,hora:ev.hora,local:ev.local.trim(),convidados:nConv,tipo:ev.tipo,total:q2.total,km:g&&g.km!=null?g.km:null,loja:g&&g.loja?g.loja:null,fora,uf:fora?(g.uf||""):"",...orcFields(q2,g,link2)});
    setStep(2);
  };
  const menor=nConv>0&&nConv<EV_MIN;
  // Nome entra na exigência: sem ele o orçamento gera lead anônimo e contrato
  // sem contratante. Dois nomes bastam para não passar iniciais soltas.
  const nomeOk=cad.nome.trim().length>=3;
  const ok1=nomeOk&&ev.data&&ev.local.trim()&&nConv>=EV_MIN&&zapOk;
  const waMenor=()=>{
    const l=[`*Evento Bentô — menos de ${EV_MIN} convidados* 🎉`,"Olá! Gostaria de levar a Bentô para um evento menor e ver outras possibilidades de serviço.",
      ev.data&&`*Data:* ${ev.data.split("-").reverse().join("/")}`,
      ev.hora&&`*Horário previsto:* ${ev.hora}`,
      ev.local.trim()&&`*Local:* ${ev.local.trim()}`,
      nConv>0&&`*Convidados:* ${nConv}`].filter(Boolean);
    tk("Conversão · Evento menor que o mínimo");
    window.open(`https://wa.me/${WHATS_REVENDA}?text=${encodeURIComponent(l.join("\n"))}`,"_blank","noopener,noreferrer");
  };
  // Fechar por QUANTIDADE DE ITENS (ex.: 40 picolés) não entra no orçamento
  // online: lá o cálculo é por pessoa, e misturar as duas réguas na mesma tela
  // produz dois preços para o mesmo evento. Esse caminho vai direto para o
  // WhatsApp, onde a equipe monta à mão.
  const waItens=()=>{
    const l=["*Evento Bentô — fechar por quantidade de itens* 🍦",
      "Olá! Prefiro fechar por quantidade de itens (picolés e/ou potinhos de gelato) em vez de por pessoa.",
      ev.data&&`*Data:* ${ev.data.split("-").reverse().join("/")}`,
      ev.hora&&`*Horário previsto:* ${ev.hora}`,
      ev.local.trim()&&`*Local:* ${ev.local.trim()}`,
      nConv>0&&`*Convidados (referência):* ${nConv}`,
      `*Produtos:* ${ev.tipo}`].filter(Boolean);
    tk("Conversão · Evento por quantidade de itens");
    window.open(`https://wa.me/${WHATS_REVENDA}?text=${encodeURIComponent(l.join("\n"))}`,"_blank","noopener,noreferrer");
  };
  const emailOk=e=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());
  const docOk=d2=>[11,14].includes(d2.replace(/\D/g,"").length);
  const ok3=cad.nome.trim()&&docOk(cad.doc)&&emailOk(cad.email)&&cad.zap.replace(/\D/g,"").length>=10&&cad.consent;
  const doEnviar=(conflito)=>{
    // link interno: abre o contrato pré-preenchido para a equipe revisar e gerar o PDF
    const payload=mkPayload(q,geo);
    const linkContrato=mkLink(payload);
    const linhas=[
      "*Novo orçamento — Eventos Bentô* 🎉","",
      conflito&&`⚠️ *Atenção:* esta data pode já ter um evento confirmado. Gostaria de verificar a disponibilidade (outro horário${EV_TEM_UPGRADE(ev.formato)?" ou o carrinho":""}) para o meu também.${EV_TEM_UPGRADE(ev.formato)?` Sei que, se precisar subir do balcão para o carrinho, a logística extra é de ${fmtBRL(EV_UPGRADE_LOGISTICA)}.`:""} 🙏`,"",
      "*— Dados do contratante —*",
      `*Nome:* ${cad.nome.trim()}`,
      `*CPF/CNPJ:* ${cad.doc.trim()}`,
      `*E-mail:* ${cad.email.trim()}`,
      `*WhatsApp:* ${cad.zap.trim()}`,
      cad.empresa.trim()&&`*Empresa:* ${cad.empresa.trim()}`,"",
      "*— Dados do evento —*",
      `*Data:* ${ev.data.split("-").reverse().join("/")}`,
      ev.hora&&`*Horário previsto para início:* ${ev.hora}`,
      `*Local:* ${ev.local.trim()}`,
      `*Convidados:* ${ev.convidados}`,
      `*Formato:* ${q.formatoNome} — ${q.servico}`,
      `*Produtos:* ${ev.tipo}`,
      `*Sabores:* ${txtSabores(q)||`até ${q.sabores}`}`,
      `*Rendimento:* ${q.rend}`,
      q.promotoras>0?`*Promotoras:* ${q.promotoras} uniformizada${q.promotoras>1?"s":""} e treinada${q.promotoras>1?"s":""}`:"*Equipe:* sem atendente (itens pré-envasados e selados)","",
      "*— Orçamento online —*",
      `*Serviço (R$ ${q.preco} × ${ev.convidados}):* ${fmtBRL(q.base)}`,
      geo&&geo.ok?`*Logística (~${br(geo.km)} km · Bentô ${geo.loja} · ida e volta):* ${fmtBRL(q.logistica)}`:"*Logística:* a confirmar",
      q.potinhos>0&&`*Potinhos ou rótulos personalizados (2/pessoa${q.persFator>1?" · +20% quantidade menor":""}):* ${fmtBRL(q.potinhos)}`,
      q.carrinho>0&&`*Personalização da estrutura:* ${fmtBRL(q.carrinho)}`,
      q.persACombinar.length>0&&`*A combinar:* ${q.persACombinar.join(", ")}`,
      q.corporativo&&"*Evento corporativo 300+:* condições especiais",
      `*Total estimado:* ${fmtBRL(q.total)}`,
      cad.obs.trim()&&`*Observações:* ${cad.obs.trim()}`,"",
      "_Solicito a formulação do contrato para assinatura online._","",
      `📄 *Contrato pré-preenchido (uso interno):*\n${linkContrato}`,
    ].filter(Boolean);
    tk("Conversão · Orçamento de evento");
    postLead({stage:"contrato",phone:cad.zap.trim(),nome:cad.nome.trim(),email:cad.email.trim(),doc:cad.doc.trim(),empresa:cad.empresa.trim(),obs:cad.obs.trim(),data:ev.data,hora:ev.hora,local:ev.local.trim(),convidados:nConv,tipo:ev.tipo,total:q.total,km:geo&&geo.ok?geo.km:null,loja:geo&&geo.ok?geo.loja:null,...orcFields(q,geo,linkContrato),saboresEscolha:txtSabores(q)||""});
    window.open(`https://wa.me/${WHATS_REVENDA}?text=${encodeURIComponent(linhas.join("\n"))}`,"_blank","noopener,noreferrer");
  };
  // Entrar no passo dos sabores: quem ainda não escolheu (ou mudou o evento e
  // a escolha antiga não cabe mais) começa com a sugestão equilibrada — o
  // empurrão para uma combinação simples, que a pessoa troca se quiser.
  const irParaSabores=()=>{
    if(!escolha||(escolha.origem!=="equipe"&&!validarEscolhaSabores(escolha,limites).ok))
      setEscolha({...sugestaoEquilibrada(limites),origem:"regra",motivo:"Combinação equilibrada para começar: chocolate, fruta e sabores que agradam a maioria. Troque o que quiser."});
    tk("Eventos · Escolher sabores");
    setStep(3);
  };
  // Antes de fechar: checa se a data já tem evento reservado (bloqueio suave, não trava o negócio)
  const enviar=async()=>{
    setBusy(true);
    let booked=false;
    try{
      const r=await fetch(`/api/booked?d=${encodeURIComponent(ev.data)}`,{cache:"no-store"});
      if(r.ok){ const j=await r.json(); booked=!!(j&&j.booked); }
    }catch{}
    setBusy(false);
    if(booked){ tk("Eventos · Data já reservada"); setConflict(true); return; }
    doEnviar(false);
  };
  const Row=({l,v,strong})=>(
    <div style={{display:"flex",justifyContent:"space-between",gap:10,padding:"9px 0",borderBottom:`1px solid ${T.borderSoft}`}}>
      <span className="fb" style={{fontSize:14,color:T.inkSoft}}>{l}</span>
      <span className={strong?"fd":"fb"} style={{fontSize:strong?16:13,color:strong?T.pistacheDark:T.ink,fontWeight:strong?600:500,textAlign:"right"}}>{v}</span>
    </div>
  );
  return(
    <Folha raizRef={raizModal} titulo="Nos leve para seu evento" apoio={`Passo ${step} de 4: ${["seus dados","orçamento","sabores","contrato"][step-1]}`} cor="is-ambar" largura={560} onClose={onClose}>
        <div style={{padding:22}}>
          {step===1&&(<>
            {/* Três formatos, três fotos. Antes a tira mostrava só o carrinho,
                e o carrinho agora é o maior dos três — abrir a tela com ele era
                anunciar estrutura de 100 pessoas para quem tem 25. */}
            <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8,marginBottom:12}}>
              {EV_FORMATOS.map(f=>(
                <img key={f.id} src={f.img} alt={f.alt} loading="lazy"
                  style={{width:"100%",aspectRatio:"3 / 4",objectFit:"cover",borderRadius:12,
                          border:`1px solid ${T.border}`,opacity:ev.formato===f.id?1:0.55,transition:"opacity .2s"}}
                  onError={onImgErr}/>
              ))}
            </div>
            <div className="fb" style={{fontSize:14,color:T.inkSoft}}>Três formas de levar a Bentô para o seu evento — da caixa térmica que se serve sozinha ao carrinho completo. Preencha e veja seu orçamento na hora:</div>
            <label className="c-rot" htmlFor="campo-1">Seu nome *</label>
            <input id="campo-1" className="c-campo" value={cad.nome} onChange={e=>setC("nome",e.target.value)} placeholder="Nome de quem contrata" autoComplete="name"/>
            <label className="c-rot" htmlFor="campo-2">Deixe seu WhatsApp (com DDD) *</label>
            <input id="campo-2" className="c-campo" value={cad.zap} onChange={e=>setC("zap",e.target.value)} placeholder="(27) 99999-9999" inputMode="tel"/>
            <div className="fb" style={{fontSize:13,color:T.inkSoft,marginTop:5,lineHeight:1.4}}>Deixe seu contato para a gente te enviar o orçamento e mais informações do evento. Sem compromisso.</div>
            <label className="c-rot" htmlFor="campo-3">Data do evento *</label>
            <input id="campo-3" type="date" className="c-campo" value={ev.data} onChange={e=>setE("data",e.target.value)}/>
            <label className="c-rot" htmlFor="campo-4">Horário previsto para início</label>
            <input id="campo-4" type="time" className="c-campo" value={ev.hora} onChange={e=>setE("hora",e.target.value)}/>
            <label className="c-rot" htmlFor="campo-5">Local (cidade / espaço) *</label>
            <input id="campo-5" className="c-campo" value={ev.local} onChange={e=>setE("local",e.target.value)} placeholder="Ex.: Vitória — Cerimonial X"/>
            <label className="c-rot" htmlFor="campo-6">Quantidade de convidados * (mín. {EV_MIN})</label>
            <input id="campo-6" type="number" min={EV_MIN} className="c-campo" value={ev.convidados} onChange={e=>setConvidados(e.target.value)} inputMode="numeric"/>
            <div style={{display:"flex",gap:6,marginTop:8,flexWrap:"wrap"}}>
              {[20,40,80,150,300].map(n=>(
                <button key={n} onClick={()=>setConvidados(n)} className="fm" aria-pressed={Number(ev.convidados)===n} style={{fontSize:15,minHeight:44,minWidth:52,padding:"0 14px",borderRadius:999,border:`1px solid ${Number(ev.convidados)===n?T.pistacheDark:T.border}`,background:Number(ev.convidados)===n?T.pistacheDark:"transparent",color:Number(ev.convidados)===n?T.surface:T.inkSoft,cursor:"pointer"}}>{n}</button>
              ))}
            </div>
            {/* O formato define preço por pessoa, equipe e se o produto sai
                servido na hora ou pré-envasado. Formato fora da faixa não some
                da tela: fica visível e desabilitado, dizendo por quê — sumir
                deixaria a pessoa sem entender que a opção existe. */}
            <p className="c-rot">Como levar a Bentô?</p>
            <div style={{display:"grid",gap:8}}>
              {EV_FORMATOS.map(f=>{
                const cabe=EV_CABE(f,nConv), sel=ev.formato===f.id;
                const faixa=f.max==null?`${f.min}+ convidados`:`${f.min} a ${f.max} convidados`;
                return(
                  <button key={f.id} onClick={()=>cabe&&setFormato(f.id)} disabled={!cabe} aria-pressed={sel}
                    className="fb" style={{textAlign:"left",display:"flex",gap:11,alignItems:"flex-start",
                      padding:"11px 12px",borderRadius:12,cursor:cabe?"pointer":"not-allowed",
                      border:`1.5px solid ${sel?T.pistacheDark:T.border}`,
                      background:sel?T.realce:"transparent",opacity:cabe?1:.74}}>
                    <img src={f.img} alt="" aria-hidden="true" loading="lazy"
                      style={{width:52,height:66,objectFit:"cover",borderRadius:8,flexShrink:0,border:`1px solid ${T.border}`}} onError={onImgErr}/>
                    <span style={{flex:1,minWidth:0}}>
                      <span style={{display:"flex",alignItems:"baseline",gap:7,flexWrap:"wrap"}}>
                        <span className="fd" style={{fontSize:15.5,color:T.ink}}>{f.nome}</span>
                        <span className="fm" style={{fontSize:13,color:T.accentInk}}>{f.sub}</span>
                      </span>
                      <span style={{display:"block",fontSize:13,color:T.inkSoft,marginTop:2}}>{faixa} · R$ {f.preco} por pessoa</span>
                      <span style={{display:"block",fontSize:14,color:T.ink,marginTop:5,lineHeight:1.45}}>{f.resumo}</span>
                      <span style={{display:"block",fontSize:13,color:T.inkSoft,marginTop:4}}>{f.servico}</span>
                      {!cabe&&<span style={{display:"block",fontSize:13,color:T.accentInk,marginTop:5}}>
                        {nConv>0?(nConv<f.min?`A partir de ${f.min} convidados.`:`Até ${f.max} convidados. Acima disso, o formato seguinte atende melhor.`):`${faixa}.`}
                      </span>}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="c-rot">O que servir?</p>
            <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
              {["Gelatos","Picolés","Mix (gelatos + picolés)"].map(o=>(
                <button key={o} onClick={()=>setE("tipo",o)} className="fb" style={{flex:1,minWidth:110,minHeight:48,padding:"0 10px",borderRadius:999,border:`1px solid ${ev.tipo===o?T.pistacheDark:T.border}`,background:ev.tipo===o?T.pistacheDark:"transparent",color:ev.tipo===o?T.surface:T.ink,fontSize:14,fontWeight:500,cursor:"pointer"}}>{o}</button>
              ))}
            </div>
            <p className="c-rot">Personalização (opcional · custo a combinar)</p>
            <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
              {EV_PERS_DE(ev.formato).map(p=>(
                <button key={p} onClick={()=>togglePers(p)} className="fb" aria-pressed={ev.pers.includes(p)} style={{fontSize:15,minHeight:44,padding:"0 16px",borderRadius:999,border:`1px solid ${ev.pers.includes(p)?T.pistacheDark:T.border}`,background:ev.pers.includes(p)?T.realce:"transparent",color:T.ink,cursor:"pointer"}}>{p}</button>
              ))}
            </div>
            {/* REFERÊNCIA ABERTA, não escondida atrás do checkbox.
                Antes esta foto só aparecia depois de marcar "potinhos
                personalizados" — ou seja, só via quem já sabia que a
                personalização existia. Quem precisa ver é justamente quem NÃO
                sabe: a empresa que está orçando um evento e não imagina que o
                potinho pode sair com a marca dela. Prova de que funciona não
                pode ficar atrás da pergunta que ela responde.
                Foto de evento real, e não render — nenhum render mostra um
                rótulo impresso de verdade. Uso do nome da cliente autorizado
                pelo dono. */}
            <div style={{marginTop:12,background:T.bgWarm,border:`1px solid ${ev.pers.length&&EV_POTINHOS(ev.pers)?T.pistacheDark:T.border}`,borderRadius:12,overflow:"hidden",transition:"border-color .2s"}}>
              {/* Largura total, não miniatura: a 78px o rótulo — que é o
                  argumento inteiro — vira borrão. Aqui o nome se lê. */}
              <img src="/eventos/caixa-real.jpg" alt="Caixa térmica Bentô aberta num evento, com potinhos de gelato trazendo o rótulo personalizado da empresa contratante" loading="lazy"
                style={{display:"block",width:"100%",maxWidth:"100%",aspectRatio:"5 / 4",objectFit:"cover"}} onError={onImgErr}/>
              <div style={{padding:"11px 13px"}}>
                <div className="fm" style={{fontSize:13,color:T.accentInk}}>Empresas e marcas</div>
                <div className="fb" style={{fontSize:14,color:T.inkSoft,lineHeight:1.5,marginTop:4}}>
                  Cada potinho pode sair com <strong style={{color:T.ink}}>o seu nome, a sua marca ou a arte do evento</strong> no rótulo —
                  em qualquer um dos três formatos. Foto de um evento real que atendemos.
                  {!EV_POTINHOS(ev.pers)&&<> Marque <strong style={{color:T.ink}}>“Potinhos ou rótulos personalizados”</strong> acima para incluir no orçamento.</>}
                </div>
              </div>
            </div>
            {menor?(
              <div style={{marginTop:18,background:T.realce,border:`1px solid ${T.pistacheDark}55`,borderRadius:20,padding:"16px"}}>
                <div className="fd" style={{fontSize:16,color:T.ink}}>Evento com menos de {EV_MIN} convidados?</div>
                <div className="fb" style={{fontSize:14,color:T.inkSoft,marginTop:6,lineHeight:1.5}}>O orçamento online começa em <strong>{EV_MIN} pessoas</strong>, que é a nossa caixa térmica. Para grupos menores dá para fechar <strong>por quantidade de itens</strong> — fale com a gente que montamos sob medida.</div>
                <button onClick={waMenor} className="fb" style={{width:"100%",marginTop:14,padding:"13px",borderRadius:999,border:"none",background:T.ink,color:"#fff",fontSize:15,fontWeight:600,cursor:"pointer"}}>Falar no WhatsApp</button>
              </div>
            ):(<>
              {/* Fora do ES: diz onde entendeu que é, para o cliente corrigir se
                  a busca errou, e não deixa seguir. Só aparece com CERTEZA — se
                  não localizamos, o orçamento segue e a equipe confirma. */}
              {/* Fora do ES: diz onde entendeu que é, para o cliente corrigir se
                  a busca errou, e não deixa seguir. Só aparece com CERTEZA — se
                  não localizamos, o orçamento segue e a equipe confirma. */}
              {geo&&geo.fora&&(
                <div role="alert" style={{marginTop:16,border:`1px solid ${T.accent}`,borderRadius:20,padding:"16px 17px",background:T.surface}}>
                  <div className="fm" style={{fontSize:13,color:T.accent}}>
                    Fora da nossa área
                  </div>
                  <div className="fd" style={{fontSize:19,color:T.pistacheDark,marginTop:5,lineHeight:1.2}}>
                    Que pena — ainda não chegamos {geo.uf?<>a{/^[AEIOU]/i.test(geo.uf)?"o":""} {geo.uf}</>:"nesse estado"}
                  </div>
                  <p className="fb" style={{fontSize:15,color:T.ink,lineHeight:1.6,margin:"9px 0 0"}}>
                    Nossas estruturas saem das lojas de <strong>Vitória</strong>, e por enquanto atendemos eventos
                    só no <strong>Espírito Santo</strong>. Adoraríamos levar a Bentô para o seu evento — mas seria
                    desonesto prometer o que a gente ainda não consegue entregar aí.
                  </p>
                  {geo.endereco&&(
                    <p className="fb" style={{fontSize:13,color:T.inkSoft,lineHeight:1.5,margin:"10px 0 0"}}>
                      Entendemos o local como <strong>{geo.endereco}</strong>. Se não for aí, é só corrigir o local
                      do evento acima e tentar de novo.
                    </p>
                  )}
                  <a href={"https://wa.me/5527999159995?text="+encodeURIComponent("Oi! Meu evento é "+(geo.uf?("em "+geo.uf):"fora do ES")+" — dá para conversar sobre uma exceção?")}
                    target="_blank" rel="noopener" onClick={()=>tk("Evento · Fora do ES · WhatsApp")}
                    className="fm" style={{display:"inline-block",marginTop:13,fontSize:13,
                      background:T.pistacheDark,color:T.surface,borderRadius:999,padding:"11px 17px",textDecoration:"none"}}>
                    Quero conversar assim mesmo
                  </a>
                  <p className="fb" style={{fontSize:13,color:T.inkSoft,lineHeight:1.5,margin:"10px 0 0"}}>
                    Se um dia formos para o seu estado, você vai saber — é só nos seguir no Instagram
                    <strong> @bentogelatos</strong>.
                  </p>
                </div>
              )}
              {/* Botão travado sem dizer por quê é o jeito mais rápido de perder
                  quem estava a um campo de concluir. */}
              {!ok1&&!busy&&(()=>{
                const falta=[];
                if(!nomeOk) falta.push("seu nome");
                if(!zapOk) falta.push("um WhatsApp com DDD");
                if(!ev.data) falta.push("a data do evento");
                if(!ev.local.trim()) falta.push("o local");
                if(!(nConv>=EV_MIN)) falta.push(`pelo menos ${EV_MIN} convidados`);
                return falta.length?(
                  <div className="fb" style={{fontSize:14,color:T.inkSoft,marginTop:14,lineHeight:1.5}}>
                    Falta {falta.length>1?falta.slice(0,-1).join(", ")+" e "+falta.at(-1):falta[0]} para ver o orçamento.
                  </div>
                ):null;
              })()}
              <button onClick={verOrcamento} disabled={!ok1||busy} className="fb" style={{width:"100%",marginTop:20,padding:"14px",borderRadius:999,border:"none",background:ok1&&!busy?T.pistacheDark:T.border,color:ok1&&!busy?T.surface:T.inkSoft,fontSize:15,fontWeight:600,cursor:ok1&&!busy?"pointer":"not-allowed"}}>{busy?"Montando seu orçamento…":"Ver meu orçamento"}</button>
              {!ok1&&<div className="fb" style={{fontSize:13,color:T.inkSoft,textAlign:"center",marginTop:8}}>Preencha WhatsApp, data, local e ao menos {EV_MIN} convidados.</div>}
              {/* Por item é a outra régua de preço. Fica fora do orçamento online
                  de propósito — dois cálculos na mesma tela dariam dois preços
                  para o mesmo evento. Aqui vira conversa. */}
              <button onClick={waItens} className="fb" style={{width:"100%",marginTop:12,padding:"12px",borderRadius:999,border:`1px solid ${T.border}`,background:"transparent",color:T.ink,fontSize:14,cursor:"pointer",lineHeight:1.4}}>
                Prefere fechar por <strong>quantidade de itens</strong> (a partir de 30 picolés ou potinhos)? Falar no WhatsApp
              </button>
            </>)}
          </>)}

          {step===2&&(<>
            <div className="fm" style={{fontSize:13,color:T.pistacheDark,marginBottom:10}}>Seu orçamento online</div>
            <div style={{background:T.bg,border:`1.5px solid ${T.pistacheDark}`,borderRadius:20,padding:"6px 16px 4px"}}>
              <Row l="Formato" v={q.formatoNome} strong/>
              <Row l="Convidados" v={ev.convidados}/>
              <Row l="Produtos" v={ev.tipo}/>
              <Row l="Sabores inclusos" v={`até ${q.sabores}`}/>
              <Row l="Rendimento" v={q.rend}/>
              <Row l="Equipe" v={q.promotoras>0
                ?`${q.promotoras} promotora${q.promotoras>1?"s":""} uniformizada${q.promotoras>1?"s":""} e treinada${q.promotoras>1?"s":""}`
                :"Sem atendente — itens pré-envasados"}/>
              <Row l={`Serviço (R$ ${q.preco} × ${ev.convidados})`} v={fmtBRL(q.base)}/>
              {geo&&geo.ok
                ? <>
                    <Row l={`Logística · ~${br(geo.km)} km da Bentô ${geo.loja} (ida e volta)`} v={fmtBRL(q.logistica)}/>
                    {/* Mostra o endereço que a busca CASOU. Sem isto, um
                        casamento errado passa despercebido e vira preço errado —
                        que é justamente o risco de geocodificar texto livre. */}
                    {geo.endereco&&<div className="fb" style={{fontSize:13,color:T.inkSoft,lineHeight:1.5,padding:"0 0 8px",marginTop:-4}}>
                      Localizamos em <strong>{geo.endereco}</strong>. Se não for aí, corrija o local acima —
                      o valor da logística muda junto.
                    </div>}
                  </>
                : <>
                    {/* Aqui só chega quem NÃO foi localizado: fora do ES é
                        barrado antes, e o orçamento nem é gerado. */}
                    <Row l="Logística (deslocamento)" v="a confirmar"/>
                    <div className="fb" style={{fontSize:13,color:T.inkSoft,lineHeight:1.5,padding:"0 0 8px",marginTop:-4}}>
                      Não conseguimos localizar esse endereço. A equipe confirma o deslocamento com você —
                      o restante do orçamento já vale.
                    </div>
                  </>}
              {q.potinhos>0&&<Row l={`Potinhos ou rótulos personalizados (2/pessoa · R$ ${q.persUnit.toFixed(2).replace(".",",")}${q.persFator>1?" · quantidade menor":""})`} v={fmtBRL(q.potinhos)}/>}
              {q.carrinho>0&&<Row l={`Personalização da estrutura${q.persFator>1?" (quantidade menor)":""}`} v={fmtBRL(q.carrinho)}/>}
              {q.persACombinar.length>0&&<Row l={q.persACombinar.join(" · ")} v="a combinar"/>}
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"14px 0 10px"}}>
                <span className="fb" style={{fontSize:14,color:T.inkSoft}}>
                  Total estimado{q.logistica==null&&<span style={{display:"block",fontSize:13}}>sem o deslocamento</span>}
                </span>
                <span className="fd" style={{fontSize:28,color:T.pistacheDark,fontWeight:600}}>{fmtBRL(q.total)}</span>
              </div>
            </div>
            {/* Só quando REALMENTE não localizamos. Antes isto aparecia junto com
                o card que dizia o estado do cliente — a tela se contradizia. */}
            {geo&&!geo.ok&&!geo.ambiguo&&(
              <div className="fb" style={{marginTop:10,fontSize:14,color:T.inkSoft,lineHeight:1.5}}>Não conseguimos localizar o endereço para calcular a logística — confirmamos o deslocamento no fechamento. Dica: volte e inclua bairro e cidade no local.</div>
            )}
            {/* Nome que existe em mais de um estado ("Anchieta" é do ES e de SC).
                Chutar um dos dois erra o preço na metade das vezes, então o
                orçamento sai sem o deslocamento e a tela pede o desempate. */}
            {geo&&geo.ambiguo&&(
              <div className="fb" style={{marginTop:10,fontSize:14,color:T.ink,lineHeight:1.5,background:T.alertaBg,border:`1px solid ${T.accent}55`,borderRadius:20,padding:"11px 13px"}}>
                Existe mais de um lugar com esse nome — um {geo.uf?<>n{/^[AEIOU]/i.test(geo.uf)?"o":"a"} <strong>{geo.uf}</strong></>:"fora do estado"} e outro no Espírito Santo
                {geo.sugestao?<> (<strong>{geo.sugestao}</strong>)</>:null}. Para a logística entrar no valor, volte e escreva a <strong>cidade e o estado</strong> no local.
              </div>
            )}
            {geo&&geo.ok&&(
              <div className="fb" style={{marginTop:10,fontSize:13,color:T.inkSoft,lineHeight:1.5}}>Logística estimada a partir da nossa loja mais próxima (Bentô {geo.loja}), incluindo combustível e deslocamento médios.</div>
            )}
            {q.corporativo&&(
              <div className="fb" style={{marginTop:12,background:T.realce,border:`1px solid ${T.pistacheDark}55`,borderRadius:20,padding:"11px 14px",fontSize:14,color:T.ink,lineHeight:1.5}}><strong>Evento corporativo com mais de 300 pessoas?</strong> Você tem condições especiais — o valor final pode ficar ainda melhor no fechamento.</div>
            )}
            {q.persACombinar.length>0&&(
              <div className="fb" style={{marginTop:10,fontSize:14,color:T.inkSoft,lineHeight:1.5}}>{q.persACombinar.join(", ")}: valores combinados diretamente com nossa equipe.</div>
            )}
            <div className="fb" style={{marginTop:10,fontSize:13,color:T.inkSoft,lineHeight:1.5}}>Estimativa online sujeita a confirmação de data, logística e proposta final em contrato.</div>
            <div style={{display:"flex",gap:8,marginTop:18}}>
              <button onClick={()=>setStep(1)} className="fb" style={{padding:"14px 18px",borderRadius:999,border:`1px solid ${T.border}`,background:"transparent",color:T.ink,fontSize:15,cursor:"pointer"}}>Ajustar</button>
              <button onClick={irParaSabores} className="fb" style={{flex:1,padding:"14px",borderRadius:999,border:"none",background:T.pistacheDark,color:T.surface,fontSize:15,fontWeight:600,cursor:"pointer"}}>Escolher sabores</button>
            </div>
          </>)}

          {step===3&&(<>
            <EventoSabores evento={{convidados:nConv,tipo:ev.tipo,formato:ev.formato,formatoNome:q.formatoNome}} limites={limites}
              valor={escolha||{gelatos:[],picoles:[]}} onChange={setEscolha} iaAtiva={iaAtiva===true} notas={notasSabores} onNotas={setNotasSabores}
              onEquipeEscolhe={()=>{setEscolha({gelatos:[],picoles:[],origem:"equipe"});tk("Eventos · Sabores · Equipe escolhe");levarNotas();setStep(4);}}
              rodape={<>
                {!saboresOk&&escolha&&<div className="fb" style={{fontSize:14,color:T.inkSoft,marginBottom:8}}>{limites.gelatos>0&&limites.picoles>0?"Escolha ao menos um gelato e um picolé.":"Escolha ao menos um sabor."}</div>}
                <div style={{display:"flex",gap:8}}>
                  <button onClick={()=>setStep(2)} className="fb" style={{padding:"14px 18px",borderRadius:999,border:`1px solid ${T.border}`,background:"transparent",color:T.ink,fontSize:15,cursor:"pointer"}}>Orçamento</button>
                  <button onClick={()=>{tk("Eventos · Sabores escolhidos");levarNotas();setStep(4);}} disabled={!saboresOk} className="fb" style={{flex:1,padding:"14px",borderRadius:999,border:"none",background:saboresOk?T.pistacheDark:T.border,color:saboresOk?T.surface:T.inkSoft,fontSize:15,fontWeight:600,cursor:saboresOk?"pointer":"not-allowed"}}>Continuar</button>
                </div>
              </>}/>
          </>)}

          {step===4&&(<>
            <div className="fb" style={{fontSize:14,color:T.inkSoft}}>Quase lá! Com seus dados, nossa equipe formula o <strong style={{color:T.ink}}>contrato para assinatura online</strong> e confirma os detalhes:</div>
            <label className="c-rot" htmlFor="campo-7">Nome completo *</label>
            <input id="campo-7" className="c-campo" value={cad.nome} onChange={e=>setC("nome",e.target.value)} placeholder="Seu nome"/>
            <label className="c-rot" htmlFor="campo-8">CPF ou CNPJ *</label>
            <input id="campo-8" className="c-campo" value={cad.doc} onChange={e=>setC("doc",e.target.value)} placeholder="000.000.000-00" inputMode="numeric"/>
            <label className="c-rot" htmlFor="campo-9">E-mail *</label>
            <input id="campo-9" type="email" className="c-campo" value={cad.email} onChange={e=>setC("email",e.target.value)} placeholder="voce@email.com"/>
            <label className="c-rot" htmlFor="campo-10">WhatsApp (com DDD) *</label>
            <input id="campo-10" className="c-campo" value={cad.zap} onChange={e=>setC("zap",e.target.value)} placeholder="(27) 99999-9999" inputMode="tel"/>
            <label className="c-rot" htmlFor="campo-11">Empresa (se corporativo)</label>
            <input id="campo-11" className="c-campo" value={cad.empresa} onChange={e=>setC("empresa",e.target.value)} placeholder="Opcional"/>
            <label className="c-rot" htmlFor="campo-12">Observações</label>
            <textarea id="campo-12" className="c-campo" rows={2} value={cad.obs} onChange={e=>setC("obs",e.target.value)} placeholder="Horário, tema da festa, restrições…"/>
            <div style={{background:T.bgWarm,border:`1px solid ${T.border}`,borderRadius:20,padding:"10px 14px",marginTop:14,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <span className="fb" style={{fontSize:14,color:T.inkSoft}}>{ev.convidados} convidados · {ev.data.split("-").reverse().join("/")}</span>
              <span className="fd" style={{fontSize:18,color:T.pistacheDark,fontWeight:600}}>{fmtBRL(q.total)}</span>
            </div>
            <label style={{display:"flex",gap:9,alignItems:"flex-start",marginTop:16,cursor:"pointer"}}>
              <input type="checkbox" checked={cad.consent} onChange={e=>setC("consent",e.target.checked)} style={{marginTop:3,accentColor:T.pistacheDark,width:16,height:16,flexShrink:0}}/>
              <span className="fb" style={{fontSize:13,color:T.inkSoft,lineHeight:1.45}}>Autorizo o uso dos meus dados para contato e elaboração do orçamento/contrato, conforme a <a href="/?privacidade=1" target="_blank" rel="noopener noreferrer" style={{color:T.pistacheDark,textDecoration:"underline"}}>Política de Privacidade</a>.</span>
            </label>
            {conflict?(
              <div style={{marginTop:14,background:"#F2E2C5",border:"1px solid #D9BD8A",borderRadius:20,padding:"14px 16px"}}>
                <div className="fb" style={{fontSize:15,color:"#7A5320",fontWeight:600,lineHeight:1.4}}>Já temos um evento confirmado nessa data.</div>
                <div className="fb" style={{fontSize:14,color:"#7A5320",marginTop:6,lineHeight:1.5}}>Mas calma — às vezes conseguimos encaixar no mesmo dia em <strong>outro horário</strong>.{EV_TEM_UPGRADE(ev.formato)&&<> E se o balcão for o que está reservado, dá para subir para o <strong>carrinho</strong> com <strong>{fmtBRL(EV_UPGRADE_LOGISTICA)} a mais de logística</strong>.</>} Fale com a gente que verificamos para o seu evento.</div>
                <button onClick={()=>doEnviar(true)} className="fb" style={{width:"100%",marginTop:12,padding:"13px",borderRadius:999,border:"none",background:T.ink,color:"#fff",fontSize:15,fontWeight:600,cursor:"pointer"}}>Falar com a equipe sobre a data</button>
                <button onClick={()=>{setConflict(false);setStep(1);}} className="fb" style={{width:"100%",marginTop:8,padding:"11px",borderRadius:999,border:`1px solid ${T.border}`,background:"transparent",color:T.inkSoft,fontSize:14,cursor:"pointer"}}>Escolher outra data</button>
              </div>
            ):(
              <button onClick={enviar} disabled={!ok3||busy} className="fb" style={{width:"100%",marginTop:14,padding:"14px",borderRadius:999,border:"none",background:ok3&&!busy?T.ink:T.border,color:ok3&&!busy?"#fff":T.inkSoft,fontSize:15,fontWeight:600,cursor:ok3&&!busy?"pointer":"not-allowed"}}>{busy?"Verificando disponibilidade…":"Enviar e solicitar contrato"}</button>
            )}
            <div className="fb" style={{fontSize:13,color:T.inkSoft,textAlign:"center",marginTop:10,lineHeight:1.5}}>Seu orçamento completo abre no WhatsApp — é só confirmar o envio.<br/>Retornamos com o contrato para assinatura online.</div>
            <button onClick={()=>setStep(3)} className="fb" style={{width:"100%",marginTop:10,padding:"10px",borderRadius:999,border:"none",background:"transparent",color:T.inkSoft,fontSize:14,cursor:"pointer"}}>Voltar aos sabores</button>
          </>)}
        </div>
    </Folha>
  );
}

/* ========== FAQ NUTRICIONAL ========== */

// Quem tem açúcar adicionado sai do cadastro: a resposta antiga dizia que nenhum
// sabor levava, e a ficha mostra três que levam.
const COM_ACUCAR=[...new Set(PRODUCTS.filter(p=>p.nutrition.addedSugars>0).map(p=>p.name.replace(/ G$/,"")))].join(", ").replace(/, ([^,]*)$/," e $1");
const FAQ=[
  {q:"Posso comer na dieta?",a:"Sim, com equilíbrio. A maioria dos sabores é sem adição de açúcares e leva whey hidrolisado, mas não são alimentos de baixo valor energético: calorias e macros por porção estão na ficha de cada sabor, para você encaixar na sua meta."},
  {q:"Quem tem diabetes pode consumir?",a:`A maioria dos sabores é sem adição de açúcares, com a doçura de polióis e stévia. ${COM_ACUCAR} levam açúcar adicionado, e todos contêm carboidratos e açúcares próprios dos ingredientes (frutas, leite). Consulte seu médico ou nutricionista e confira a ficha de cada sabor antes de incluir na sua rotina.`},
  {q:"O que são polióis? Por que o aviso de efeito laxativo?",a:"Polióis (como maltitol e sorbitol) são adoçantes que usamos no lugar do açúcar. São seguros e amplamente utilizados, mas — como todo poliol — em consumo excessivo podem ter efeito laxativo em pessoas sensíveis. Por isso mantemos o aviso nas fichas, por transparência."},
  {q:"Tem lactose?",a:"A maioria dos sabores contém leite e whey (derivado do leite). Os sorbets de fruta, como Limão Siciliano e Maracujá, não levam leite na receita. Confira o selo 'Zero Lactose' na ficha de cada sabor aqui no app — é a fonte mais segura."},
  {q:"Tem glúten?",a:"A maioria dos sabores não contém glúten. As exceções são os sabores com kadaif ou pasta de pistache (ex.: Chocolate Dubai, Pistache, Pistache & Choco Branco), sempre indicadas na ficha do sabor. Todos os produtos trazem a declaração de alérgenos conforme a RDC 26/2015."},
  {q:"Qual é o sabor mais proteico?",a:"Nossos gelatos levam whey hidrolisado (proteína de alta absorção). O ranking 'mais ricos em proteína' fica na área de Tabelas Nutricionais — em geral, os sabores cremosos com whey passam de 9 g de proteína por porção."},
  {q:"Como conservar em casa?",a:"Mantenha sempre no freezer. Para a textura perfeita de gelato, tire alguns minutos antes de consumir e evite descongelar e recongelar — isso preserva a cremosidade e a qualidade do produto."},
  {q:"Onde compro?",a:"Em nossas três lojas em Vitória-ES (Praia do Canto, Jardim Camburi e Shopping Vitória) ou em casa. Toque em Entrega própria e retirada na tela inicial: lá você confere se o seu endereço está na área da nossa entrega, e se não estiver dá para retirar na loja ou pedir pelo iFood."},
];

export function FaqModal({onClose}){
  useModal(onClose);
  const[open,setOpen]=useState(0);
  return(
    <Folha titulo="Dúvidas frequentes" cor="is-ceu" largura={560} onClose={onClose}>
        <div style={{padding:"14px 18px 20px"}}>
          {FAQ.map((f,i)=>(
            <div key={i} style={{borderBottom:i<FAQ.length-1?`1px solid ${T.borderSoft}`:"none"}}>
              <button onClick={()=>setOpen(open===i?-1:i)} aria-expanded={open===i} className="fb" style={{width:"100%",textAlign:"left",background:"none",border:"none",padding:"14px 4px",display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,cursor:"pointer"}}>
                <span className="fd" style={{fontSize:16.5,color:open===i?T.pistacheDark:T.ink,lineHeight:1.25}}>{f.q}</span>
                <span className="fd" style={{fontSize:20,color:T.pistacheDark,flexShrink:0,transform:open===i?"rotate(45deg)":"none",transition:"transform .2s"}}>+</span>
              </button>
              {open===i&&<p className="fb fade" style={{fontSize:15,color:T.inkSoft,lineHeight:1.6,padding:"0 4px 16px",margin:0}}>{f.a}</p>}
            </div>
          ))}
          <p className="fb" style={{fontSize:13,color:T.inkSoft,textAlign:"center",marginTop:14,lineHeight:1.5}}>Conteúdo informativo — não substitui orientação de médico ou nutricionista.<br/>Ainda com dúvida? Chame a gente no WhatsApp (27) 99915-9995.</p>
        </div>
    </Folha>
  );
}

/* O seletor de loja saiu daqui de novo — e desta vez com o motivo registrado,
   para não voltar por engano: a tela de pedido (/pedir) já pergunta a loja E se
   é entrega ou retirada. Perguntar antes fazia o cliente responder duas vezes.
   Só faz sentido trazer de volta se substituir aquela pergunta, nunca somar. */

/* ========== SEJA BENTÔ (REVENDA / FRANQUIA) ========== */

const WHATS_REVENDA="5527999159995"; // DDI+DDD+número, só dígitos

export function SejaBento({onClose}){
  useModal(onClose);
  const[form,setForm]=useState({interesse:"Revenda",nome:"",zap:"",cidade:"",ponto:"",msg:"",consent:false});
  const[sent,setSent]=useState(false);
  const set=(k,v)=>setForm(f=>({...f,[k]:v}));
  const ok=form.nome.trim()&&form.zap.replace(/\D/g,"").length>=10&&form.cidade.trim()&&form.consent;
  const postLead=(p)=>{try{fetch("/api/lead",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(p),keepalive:true}).catch(()=>{});}catch{}};
  const enviar=()=>{
    const linhas=[
      "*Nova solicitação — Seja Bentô*",
      `*Interesse:* ${form.interesse}`,
      `*Nome:* ${form.nome.trim()}`,
      `*WhatsApp:* ${form.zap.trim()}`,
      `*Cidade/UF:* ${form.cidade.trim()}`,
      form.ponto&&`*Ponto comercial:* ${form.ponto}`,
      form.msg.trim()&&`*Mensagem:* ${form.msg.trim()}`,
    ].filter(Boolean);
    tk("Conversão · Revenda/Franquia");
    // registra o lead no nosso banco (aparece no painel) mesmo que não conclua o envio no WhatsApp
    postLead({stage:"parceria",ref:"seja-parceiro",interesse:form.interesse,nome:form.nome.trim(),phone:form.zap.trim(),cidade:form.cidade.trim(),ponto:form.ponto,msg:form.msg.trim()});
    window.open(`https://wa.me/${WHATS_REVENDA}?text=${encodeURIComponent(linhas.join("\n"))}`,"_blank","noopener,noreferrer");
    setSent(true); // libera o download do PDF só depois de gerar o lead
  };
  return(
    <Folha rotulo="Seja um revendedor ou franqueado" titulo="Seja Bentô" apoio="Conte do seu ponto e da sua cidade." cor="is-pist" onClose={onClose}>
        {sent?(
          <div style={{padding:"34px 24px",textAlign:"center"}}>
            <div style={{width:64,height:64,borderRadius:"50%",background:T.pistacheDark,color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontSize:34,fontWeight:700,margin:"0 auto"}}>✓</div>
            <div className="fd" style={{fontSize:23,color:T.ink,marginTop:14}}>Recebemos seu interesse!</div>
            <div className="fb" style={{fontSize:15,color:T.inkSoft,marginTop:8,lineHeight:1.5}}>Abrimos o WhatsApp com sua mensagem pronta — é só confirmar o envio. Enquanto isso, baixe a apresentação completa do <strong style={{color:T.ink}}>Programa de Franquias</strong>:</div>
            <a href="/franquias/programa-franquias.pdf" download target="_blank" rel="noopener" onClick={()=>tk("Franquia · Download PDF")} className="fb" style={{display:"inline-block",marginTop:20,background:T.pistacheDark,color:"#fff",borderRadius:999,padding:"15px 26px",fontSize:15,fontWeight:600,textDecoration:"none"}}>Baixar apresentação (PDF)</a>
            <div className="fb" style={{fontSize:13,color:T.inkSoft,marginTop:14}}>~1 MB · 6 páginas · documento confidencial</div>
            <button onClick={onClose} className="fb" style={{display:"block",margin:"18px auto 0",background:"transparent",border:"none",color:T.inkSoft,fontSize:14,textDecoration:"underline",cursor:"pointer"}}>Fechar</button>
          </div>
        ):(
        <div style={{padding:22}}>
          <div className="fb" style={{fontSize:14,color:T.inkSoft}}>Quer levar a Bentô para a sua cidade? Preencha abaixo — a mensagem chega direto no nosso WhatsApp e respondemos rapidinho.</div>
          <p className="c-rot">Tenho interesse em</p>
          <div style={{display:"flex",gap:8}}>
            {["Revenda","Franquia"].map(o=>(
              <button key={o} onClick={()=>set("interesse",o)} className="fb" style={{flex:1,minHeight:48,padding:"0 12px",borderRadius:999,border:`1px solid ${form.interesse===o?T.pistacheDark:T.border}`,background:form.interesse===o?T.pistacheDark:"transparent",color:form.interesse===o?T.surface:T.ink,fontSize:14,fontWeight:500}}>{o}</button>
            ))}
          </div>
          {form.interesse==="Franquia"&&<div className="fb" style={{fontSize:13,color:T.inkSoft,marginTop:8,lineHeight:1.45}}>Pode enviar por aqui que retornamos — e o modelo completo, com números e processo de seleção, está em <a href="/franqueados" target="_blank" rel="noopener" onClick={()=>tk("Parceria · Site de franquias · Formulário")} style={{color:T.pistacheDark,fontWeight:700}}>bentogelateria.com/franqueados</a>. Ao enviar, você recebe a apresentação do Programa de Franquias em PDF.</div>}
          <label className="c-rot" htmlFor="campo-13">Nome completo *</label>
          <input id="campo-13" className="c-campo" value={form.nome} onChange={e=>set("nome",e.target.value)} placeholder="Seu nome"/>
          <label className="c-rot" htmlFor="campo-14">Seu WhatsApp (com DDD) *</label>
          <input id="campo-14" className="c-campo" value={form.zap} onChange={e=>set("zap",e.target.value)} placeholder="(27) 99999-9999" inputMode="tel"/>
          <label className="c-rot" htmlFor="campo-15">Cidade / Estado *</label>
          <input id="campo-15" className="c-campo" value={form.cidade} onChange={e=>set("cidade",e.target.value)} placeholder="Ex.: Vitória / ES"/>
          <p className="c-rot">Já possui ponto comercial?</p>
          <div style={{display:"flex",gap:8}}>
            {["Sim","Não","Ainda avaliando"].map(o=>(
              <button key={o} onClick={()=>set("ponto",form.ponto===o?"":o)} className="fb" style={{flex:1,minHeight:48,padding:"0 8px",borderRadius:999,border:`1px solid ${form.ponto===o?T.pistacheDark:T.border}`,background:form.ponto===o?T.pistacheDark:"transparent",color:form.ponto===o?T.surface:T.ink,fontSize:14}}>{o}</button>
            ))}
          </div>
          <label className="c-rot" htmlFor="campo-16">Mensagem (opcional)</label>
          <textarea id="campo-16" className="c-campo" rows={3} value={form.msg} onChange={e=>set("msg",e.target.value)} placeholder="Conte um pouco sobre você, sua experiência ou sua região…"/>
          <label style={{display:"flex",gap:9,alignItems:"flex-start",marginTop:16,cursor:"pointer"}}>
            <input type="checkbox" checked={form.consent} onChange={e=>set("consent",e.target.checked)} style={{marginTop:3,accentColor:T.pistacheDark,width:16,height:16,flexShrink:0}}/>
            <span className="fb" style={{fontSize:13,color:T.inkSoft,lineHeight:1.45}}>Autorizo o uso dos meus dados para contato, conforme a <a href="/?privacidade=1" target="_blank" rel="noopener noreferrer" style={{color:T.pistacheDark,textDecoration:"underline"}}>Política de Privacidade</a>.</span>
          </label>
          <button onClick={enviar} disabled={!ok} className="fb" style={{width:"100%",marginTop:14,padding:"14px",borderRadius:999,border:"none",background:ok?T.pistacheDark:T.border,color:ok?"#fff":T.inkSoft,fontSize:15,fontWeight:600,cursor:ok?"pointer":"not-allowed",display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
            Enviar pelo WhatsApp
          </button>
          <div className="fb" style={{fontSize:13,color:T.inkSoft,textAlign:"center",marginTop:10}}>Ao enviar, o WhatsApp abre com a mensagem pronta e você recebe a <strong style={{color:T.inkSoft}}>apresentação em PDF</strong>.</div>
        </div>
        )}
    </Folha>
  );
}

/* ========== MONTE SEU POTE ========== */

// Uma casa decimal, com vírgula; zero redondo sai sem casa.
const casa=v=>v<.05?"0":br(Math.round(v*10)/10);

const CUPS=[{id:"P",label:"Pote P",g:120},{id:"M",label:"Pote M",g:170}];

export function PoteBuilder({onClose,onDelivery}){
  useModal(onClose);
  const gelatos=useMemo(()=>PRODUCTS.filter(p=>p.category==="gelato"),[]);
  const [cup,setCup]=useState("P");
  const [aId,setAId]=useState(gelatos[0]?.id);
  const [bId,setBId]=useState(gelatos[1]?.id ?? gelatos[0]?.id);
  const [ratio,setRatio]=useState(50);
  const A=gelatos.find(p=>p.id===aId)||gelatos[0];
  const B=gelatos.find(p=>p.id===bId)||gelatos[1];
  if(gelatos.length<2) return(
    <div className="fade" onClick={onClose} role="dialog" aria-modal="true" aria-label="Monte seu pote" style={{position:"fixed",inset:0,zIndex:300,display:"flex",alignItems:"center",justifyContent:"center",background:"rgba(31,35,23,0.62)",backdropFilter:"blur(4px)",padding:16}}>
      <div className="rise gn" onClick={e=>e.stopPropagation()} style={{background:T.surface,borderRadius:20,maxWidth:380,width:"100%",padding:24,textAlign:"center",border:`1px solid ${T.border}`}}>
        <div className="fd" style={{fontSize:18,color:T.ink}}>Em breve</div>
        <div className="fb" style={{fontSize:14,color:T.inkSoft,marginTop:8,lineHeight:1.5}}>Precisamos de pelo menos 2 sabores de gelato para montar seu pote. Volte já já!</div>
        <button onClick={onClose} className="fb" style={{marginTop:16,padding:"11px 18px",borderRadius:999,border:"none",background:T.pistacheDark,color:"#fff",fontWeight:600,cursor:"pointer"}}>Fechar</button>
      </div>
    </div>
  );
  const g=CUPS.find(c=>c.id===cup).g;
  const gA=Math.round(g*ratio/100), gB=g-gA;
  const per=(p,k)=>p.nutrition[k]/p.serving;       // por grama
  const tot=k=>per(A,k)*gA+per(B,k)*gB;            // total no pote
  const proteico=tot("protein")>=20;               // celebração + conquista
  useEffect(()=>{if(proteico)award("mestre-pote");},[proteico]);
  const comboTxt=`Pote ${cup} (${g} g): ${ratio}% ${A.name} + ${100-ratio}% ${B.name} · ${Math.round(tot("kcal"))} kcal · ${casa(tot("protein"))} g de proteína`;
  async function compartilharPote(){
    tk("Compartilhar · Monte seu pote");award("sem-culpa");
    const url="https://bentogelateria.com";
    try{
      const blob=await new Promise((resolve)=>{
        const c=document.createElement("canvas"); c.width=1080; c.height=1350; const x=c.getContext("2d");
        const gr=x.createLinearGradient(0,0,0,1350); gr.addColorStop(0,"#222B1A"); gr.addColorStop(1,"#0E120B"); x.fillStyle=gr; x.fillRect(0,0,1080,1350);
        x.textAlign="center";
        x.fillStyle="#B8C97A"; x.font="700 52px Georgia, serif"; x.fillText("BENTÔ", 540, 150);
        x.fillStyle="#9FB089"; x.font="600 26px Helvetica"; x.fillText("M E U   P O T E", 540, 200);
        let fs=84; const l1=`${ratio}% ${A.name}`, l2=`${100-ratio}% ${B.name}`;
        x.font=`800 ${fs}px Georgia, serif`;
        while(fs>44&&Math.max(x.measureText(l1).width,x.measureText(l2).width)>940){fs-=6;x.font=`800 ${fs}px Georgia, serif`;}
        x.fillStyle="#fff"; x.fillText(l1, 540, 520); x.fillText("+", 540, 620); x.fillText(l2, 540, 720);
        x.fillStyle="#E3C46A"; x.font="800 84px Helvetica"; x.fillText(`${casa(tot("protein"))} g de proteína`, 540, 900);
        x.fillStyle="#E9EFDC"; x.font="600 40px Helvetica"; x.fillText(`${Math.round(tot("kcal"))} kcal no pote de ${g} g`, 540, 975);
        x.fillStyle="#B8C97A"; x.font="italic 700 44px Georgia, serif"; x.fillText("Monte o seu:", 540, 1150);
        x.fillStyle="#9FB089"; x.font="500 32px Helvetica"; x.fillText("bentogelateria.com", 540, 1215);
        c.toBlob(b=>resolve(b),"image/png");
      });
      const file=blob&&new File([blob],"meu-pote-bento.png",{type:"image/png"});
      if(file&&navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],text:comboTxt+" · "+url});return;}
    }catch{/* */}
    try{if(navigator.share){await navigator.share({title:"Meu pote Bentô",text:comboTxt,url});return;}}catch{/* */}
    try{await navigator.clipboard.writeText(comboTxt+" · "+url);alert("Combinação copiada! Cole no seu story ou conversa.");}catch{alert(comboTxt);}
  }
  const Sel=({value,onChange,label})=>(
    <select value={value} onChange={e=>onChange(e.target.value)} aria-label={label} className="c-campo">
      {gelatos.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
    </select>
  );
  return(
    <Folha titulo="Monte seu pote" apoio="Dois sabores, com a conta feita para o peso do pote." cor="is-ceu" onClose={onClose}>
        <div style={{padding:22}}>
          <div className="fb" style={{fontSize:14,color:T.inkSoft,marginBottom:12}}>Escolha o tamanho e combine 2 sabores. As calorias e a proteína são calculadas para o peso real do pote.</div>
          <div style={{display:"flex",gap:8,marginBottom:18}}>
            {CUPS.map(c=>(
              <button key={c.id} onClick={()=>setCup(c.id)} className="fb" style={{flex:1,minHeight:48,padding:"0 12px",borderRadius:999,border:`1px solid ${cup===c.id?T.pistacheDark:T.border}`,background:cup===c.id?T.pistacheDark:"transparent",color:cup===c.id?T.surface:T.ink,fontSize:14,fontWeight:500}}>{c.label} · {c.g} g</button>
            ))}
          </div>
          <div style={{display:"flex",alignItems:"flex-start",gap:10}}>
            <div style={{flex:1,textAlign:"center"}}>
              <ProductArt product={A} size={84}/>
              <div className="fm" style={{fontSize:13,color:T.pistacheDark,fontWeight:600,marginTop:4}}>{gA} g</div>
              <div style={{marginTop:8}}><Sel value={aId} onChange={setAId} label="Sabor 1"/></div>
            </div>
            <div className="fd" style={{fontSize:26,color:T.pistacheDark,alignSelf:"center",paddingTop:24}}>+</div>
            <div style={{flex:1,textAlign:"center"}}>
              <ProductArt product={B} size={84}/>
              <div className="fm" style={{fontSize:13,color:T.pistacheDark,fontWeight:600,marginTop:4}}>{gB} g</div>
              <div style={{marginTop:8}}><Sel value={bId} onChange={setBId} label="Sabor 2"/></div>
            </div>
          </div>
          <div style={{marginTop:18}}>
            <input type="range" min={0} max={100} step={5} value={ratio} onChange={e=>setRatio(Number(e.target.value))} aria-label="Proporção entre os sabores" style={{width:"100%",accentColor:T.pistacheDark}}/>
            <div style={{display:"flex",justifyContent:"space-between"}}>
              <span className="fm" style={{fontSize:13,color:T.inkSoft}}>{ratio}% {A.name}</span>
              <span className="fm" style={{fontSize:13,color:T.inkSoft}}>{B.name} {100-ratio}%</span>
            </div>
          </div>
          <div className="n-cor is-verde" style={{marginTop:18,borderRadius:24,padding:"20px 18px",display:"flex",gap:12,alignItems:"center",position:"relative"}}>
            {proteico&&<span className="c-chip is-good" style={{position:"absolute",top:-14,left:"50%",transform:"translateX(-50%)",whiteSpace:"nowrap",color:"#2B3A20",background:"#E6BA6A",fontWeight:600}}>Pote com 20 g ou mais de proteína</span>}
            <div style={{flex:1,textAlign:"center"}}>
              <div className="fd" style={{fontSize:34,lineHeight:1}}>{Math.round(tot("kcal"))}</div>
              <div className="fb" style={{fontSize:14,color:"var(--vt-suave)",marginTop:4}}>kcal no pote</div>
            </div>
            <div style={{width:1,alignSelf:"stretch",background:"var(--vt-fio)"}}/>
            <div style={{flex:1,textAlign:"center"}}>
              <div className="fd" style={{fontSize:34,lineHeight:1}}>{casa(tot("protein"))} g</div>
              <div className="fb" style={{fontSize:14,color:"var(--vt-suave)",marginTop:4}}>proteína</div>
            </div>
          </div>
          <div style={{marginTop:10,display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8}}>
            {[["Carboidratos",tot("carbs")],["Gorduras",tot("fat")],["Fibras",tot("fiber")]].map(([l,v])=>(
              <div key={l} style={{background:T.bg,borderRadius:20,padding:"9px 6px",textAlign:"center"}}>
                <div className="fd" style={{fontSize:16,color:T.ink}}>{casa(v)} g</div>
                <div className="fm" style={{fontSize:13,color:T.inkSoft,marginTop:2}}>{l}</div>
              </div>
            ))}
          </div>
          <p className="fb" style={{fontSize:13,color:T.inkSoft,marginTop:12,lineHeight:1.5,textAlign:"center"}}>Referência padrão: 100 g · valores calculados proporcionalmente para o pote de {g} g.</p>
          <button onClick={compartilharPote} className="fb" style={{width:"100%",marginTop:14,padding:"12px 14px",background:"transparent",color:T.pistacheDark,border:`1px solid ${T.pistacheDark}`,borderRadius:999,fontSize:15,fontWeight:600,cursor:"pointer"}}>Compartilhar meu pote</button>
          {onDelivery&&<button onClick={()=>{try{navigator.clipboard&&navigator.clipboard.writeText(comboTxt).catch(()=>{});}catch{/* */}tk("Conversão · Pedido próprio · Monte seu pote",onDelivery);}} className="fb" style={{width:"100%",marginTop:8,padding:"13px 14px",background:T.pistacheDark,color:"#fff",border:"none",borderRadius:999,fontSize:15,fontWeight:600,cursor:"pointer"}}>Montar de verdade — pedir agora</button>}
          {onDelivery&&<div className="fb" style={{fontSize:13,color:T.inkSoft,textAlign:"center",marginTop:6}}>Sua combinação é copiada — é só colar na observação do pedido.</div>}
        </div>
    </Folha>
  );
}

/* ========== CONHEÇA A BENTÔ (apresentação em dez telas) ==========
   Cada tela é um campo de cor. Número e contagem saem do cadastro: o deck antigo
   dizia "0 g de açúcar adicionado em toda a linha", e três sabores têm. */

export function PitchDeck({onClose,onCatalog,onFaq}){
  const slides=useMemo(()=>{
    const gelatos=PRODUCTS.filter(p=>p.category==="gelato"), minis=PRODUCTS.filter(p=>p.category==="bentole"&&!/-g$/.test(p.id));
    const linha=[...gelatos,...minis], semAdicao=linha.filter(p=>sugarClaim(p)).length;
    const maisProt=gelatos.reduce((a,p)=>p.nutrition.protein>a.nutrition.protein?p:a);
    const leves=minis.filter(p=>proteinClaim(p)).reduce((a,p)=>p.nutrition.kcal<a.nutrition.kcal?p:a);
    return [
      {cor:"is-pist",t:"Gelato com propósito",d:"A primeira linha brasileira de gelato funcional: sabor de sobremesa, ficha técnica de suplemento.",fotos:["pistache-cb","choco-dubai","opereta"]},
      {cor:"is-rosa",t:"Prazer gelado ainda é sinônimo de culpa",d:"Um público crescente não encontra sobremesa gelada que entregue prazer real sem comprometer a dieta. O “fit” tradicional falha em sabor e confunde no rótulo.",itens:[["Mercado grande","Sorvete é hábito nacional."],["Mal atendido","Sabor ruim ou rótulo opaco."],["Tendência clara","Mais proteína e menos açúcar."]]},
      {cor:"is-ambar",t:"Gelato italiano, reformulado do zero",d:"Cremosidade real e desempenho nutricional na mesma receita.",itens:[["Base própria","Fibras e polióis no lugar do açúcar."],["Whey hidrolisado","A proteína que entra na massa."],["Adoçado sem sacarose",`${semAdicao} dos ${linha.length} sabores são sem adição de açúcares.`]]},
      {cor:"is-ceu",t:`${linha.length} sabores em duas linhas`,d:"Gelato servido na vitrine e picolé para levar.",itens:[[`${gelatos.length} gelatos`,"Dos clássicos ao Pistache, Dubai e Doce de Leite."],[`${minis.length} Bentôlés`,"Picolés no mini e no grande."]],fotos:["snickers","prestigio","framboesa-duo"]},
      {cor:"is-verde",t:"Indulgência com ficha de suplemento",numeros:[[`${br(maisProt.nutrition.protein)} g`,`de proteína na porção de ${maisProt.name}, o mais proteico dos gelatos`],[`${br(leves.nutrition.kcal)} kcal`,`no mini ${leves.name}, com ${br(leves.nutrition.protein)} g de proteína`],[`${semAdicao} de ${linha.length}`,"sabores sem adição de açúcares"]]},
      {cor:"is-papel",t:"Técnica que o “fit” não entrega",d:"Balanço de açúcares e sólidos calibrado para textura cremosa, whey hidrolisado e rotulagem pronta para escala.",itens:[["Tabela nutricional","RDC 429/2020 e IN 75/2020."],["Alérgicos e rotulagem","RDC 26/2015 e RDC 727/2022."]]},
      {cor:"is-aperol",t:"A ficha de cada sabor, no balcão",d:"Um QR code leva o cliente à informação nutricional, aos ingredientes e aos alérgicos.",itens:[["Ficha completa","Por porção e por 100 g."],["Comparador","Até três sabores lado a lado."],["Calculadora","Proteína pela sua meta."]]},
      {cor:"is-ceu",t:"Monte seu pote",d:"O cliente combina dois sabores no pote P (120 g) ou M (170 g) e vê na hora as calorias e a proteína da combinação."},
      {cor:"is-cacau",t:"Público premium, escala por franquia",itens:[["Público","Musculação, low-carb e rótulo limpo."],["Canais","Vitrine, franquia, para levar, internet e academias."],["Escala","Cerca de 100 picolés por receita de Bentôlé."],["Recorrência","Assinatura e venda entre linhas."]]},
      {cor:"is-pist",t:"A referência nacional em sobremesa funcional",d:"É para onde estamos indo, sem abrir mão do prazer.",fim:true},
    ];
  },[]);
  const n=slides.length;
  const [i,setI]=useState(0);
  const go=useCallback(d=>setI(v=>Math.max(0,Math.min(n-1,v+d))),[n]);
  useModal(onClose);
  const raiz=useRef(null);
  usePrendeFoco(raiz);
  useEffect(()=>{
    const h=e=>{if(e.key==="ArrowRight")go(1);else if(e.key==="ArrowLeft")go(-1);};
    window.addEventListener("keydown",h);return()=>window.removeEventListener("keydown",h);
  },[go]);
  const tx=useRef(null), s=slides[i];
  return (
    <div ref={raiz} tabIndex={-1} className={`c-deck n-cor ${s.cor}`} role="dialog" aria-modal="true" aria-label="Conheça a Bentô"
      onTouchStart={e=>tx.current=e.touches[0].clientX}
      onTouchEnd={e=>{if(tx.current==null)return;const d=e.changedTouches[0].clientX-tx.current;if(Math.abs(d)>50)go(d<0?1:-1);tx.current=null;}}>
      <div className="c-deck-topo">
        <BentoLogo size={44}/>
        <div style={{display:"flex",gap:8}}>
          {onFaq&&<button onClick={onFaq} className="c-btn c-btn-vazado">Dúvidas</button>}
          <button onClick={onClose} aria-label="Fechar" className="c-x"><X size={20}/></button>
        </div>
      </div>
      <div className="c-deck-tela" key={i} aria-live="polite">
        <div>
          <h2 className="c-h1">{s.t}</h2>
          {s.d&&<p className="c-lead" style={{marginTop:22}}>{s.d}</p>}
          {s.itens&&<ul className="c-lista c-trio">{s.itens.map(([t,d])=><li key={t}><h3 className="c-item">{t}</h3><p>{d}</p></li>)}</ul>}
          {s.numeros&&<ul className="c-lista c-trio">{s.numeros.map(([v,l])=><li key={l}><strong className="c-h2">{v}</strong><p style={{margin:"10px 0 0",fontSize:16,lineHeight:1.45,color:"var(--vt-suave)"}}>{l}</p></li>)}</ul>}
          {s.fim&&<div className="c-botoes">
            <a href={DECK_URL} target="_blank" rel="noopener noreferrer" className="c-btn c-btn-tinta">Baixar em PDF</a>
            <button onClick={onCatalog} className="c-btn c-btn-vazado">Ver os sabores</button>
            {onFaq&&<button onClick={onFaq} className="c-btn c-btn-vazado">Dúvidas frequentes</button>}
          </div>}
        </div>
        {s.fotos&&<div className="c-deck-fotos" aria-hidden="true">{s.fotos.map(id=><img key={id} src={`/novo/picoles/${id}-cartao.webp`} alt="" width={310} height={750}/>)}</div>}
      </div>
      <div className="c-deck-pe">
        <div className="c-deck-fio"><span style={{width:`${((i+1)/n)*100}%`}}/></div>
        <span className="fm">{i+1} de {n}</span>
        <button onClick={()=>go(-1)} disabled={i===0} aria-label="Anterior" className="c-redondo"><ArrowLeft size={18}/></button>
        <button onClick={()=>go(1)} disabled={i===n-1} aria-label="Próximo" className="c-redondo is-ligado"><ArrowRight size={18}/></button>
      </div>
    </div>
  );
}

const SORVETE_REF = { kcal:207, sugars:21, protein:3.5 };

function Linha({rotulo, bento, comum, unidade}){
  const max=Math.max(bento,comum,0.001);
  const pb=Math.round(bento/max*100), pc=Math.round(comum/max*100);
  const row=(nome,val,w,cor,strong)=>(
    <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:5}}>
      <span style={{width:58,fontSize:13,color:strong?T.pistacheDark:T.inkSoft,fontWeight:strong?700:500}}>{nome}</span>
      <div style={{flex:1,background:"#EDE4CF",borderRadius:12,height:18,overflow:"hidden"}}>
        <div style={{width:w+"%",height:"100%",background:cor,transition:"width .6s cubic-bezier(.2,.8,.2,1)"}}/>
      </div>
      <span style={{width:70,textAlign:"right",fontSize:14,fontWeight:strong?700:500,color:strong?T.ink:T.inkSoft}}>{casa(val)} {unidade}</span>
    </div>
  );
  return(
    <div style={{marginBottom:16}}>
      <div className="fm" style={{fontSize:13,color:T.inkSoft,marginBottom:7}}>{rotulo}</div>
      {row("Bentô",bento,pb,T.pistacheDark,true)}
      {row("Comum",comum,pc,"#C9A98F",false)}
    </div>
  );
}

export function CulpaModal({onClose,onDelivery,productId}){
  useModal(onClose);
  // Comparação por PORÇÃO real — dinâmica por sabor (padrão: Pistache, o best-seller).
  const gelatos=PRODUCTS.filter(p=>p.category==="gelato");
  const [pid,setPid]=useState(productId&&gelatos.some(p=>p.id===productId)?productId:"pistache");
  const pis = gelatos.find(p=>p.id===pid)||gelatos[0];
  const sc = pis.serving/100; // sorvete comum (por 100 g) reescalado p/ a mesma porção
  const cSug=SORVETE_REF.sugars*sc, cProt=SORVETE_REF.protein*sc, cKcal=Math.round(SORVETE_REF.kcal*sc);
  const bSug=pis.nutrition.addedSugars, bProt=pis.nutrition.protein, bKcal=pis.nutrition.kcal;
  const cubos = Math.max(0, Math.round((cSug - bSug)/4)); // 1 torrão ≈ 4 g
  const protMais = Math.max(0, bProt - cProt);

  function gerarImagem(){
    return new Promise((resolve)=>{
      const c=document.createElement("canvas"); c.width=1080; c.height=1350; const x=c.getContext("2d");
      const g=x.createLinearGradient(0,0,0,1350); g.addColorStop(0,"#222B1A"); g.addColorStop(1,"#0E120B"); x.fillStyle=g; x.fillRect(0,0,1080,1350);
      x.textAlign="center";
      x.fillStyle="#B8C97A"; x.font="700 52px Georgia, serif"; x.fillText("BENTÔ", 540, 150);
      x.fillStyle="#9FB089"; x.font="600 26px Helvetica"; x.fillText("S E M   C U L P A - Ô M E T R O", 540, 200);
      x.fillStyle="#fff"; x.font="800 230px Helvetica"; x.fillText("−"+cubos, 540, 560);
      x.fillStyle="#E9EFDC"; x.font="600 38px Helvetica"; x.fillText("torrões de açúcar adicionado por porção", 540, 625);
      x.fillStyle="#E3C46A"; x.font="800 180px Helvetica"; x.fillText("+"+protMais.toFixed(0)+"g", 540, 900);
      x.fillStyle="#E9EFDC"; x.font="600 38px Helvetica"; x.fillText("de proteína vs sorvete comum", 540, 965);
      x.fillStyle="#B8C97A"; x.font="italic 700 44px Georgia, serif"; x.fillText(pis.name+" · "+bKcal+" kcal por porção", 540, 1190);
      x.fillStyle="#9FB089"; x.font="500 30px Helvetica"; x.fillText("bentogelateria.com", 540, 1245);
      c.toBlob(b=>resolve(b),"image/png");
    });
  }
  const msg = `No nosso ${pis.name}: ~${cubos} torrões de açúcar adicionado a MENOS, +${protMais.toFixed(0)}g de proteína e só ${bKcal} kcal por porção vs sorvete comum.`;
  const url = "https://bentogelateria.com";
  async function compartilhar(){
    tk("Compartilhar · Sem culpa-ômetro");award("sem-culpa");
    try{
      const blob = await gerarImagem();
      const file = blob && new File([blob],"bento-sem-culpa.png",{type:"image/png"});
      if(file && navigator.canShare && navigator.canShare({files:[file]})){ await navigator.share({files:[file],text:msg+" "+url}); return; }
    }catch{}
    try{ if(navigator.share){ await navigator.share({title:"Bentô — sem culpa",text:msg,url}); return; } }catch{}
    try{ await navigator.clipboard.writeText(msg+" "+url); alert("Texto copiado! Cole no seu story ou conversa."); }catch{ alert(msg+" "+url); }
  }
  async function baixar(){
    tk("Baixar imagem · Sem culpa-ômetro");
    const blob = await gerarImagem(); if(!blob) return;
    const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download="bento-sem-culpa.png"; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  }

  return(
    <Folha titulo="Sem culpa-ômetro" apoio="A sua porção contra a do sorvete comum." cor="is-aperol" onClose={onClose}>
        <div style={{padding:22}}>
          <div className="fb" style={{fontSize:14,color:T.inkSoft,marginBottom:10,lineHeight:1.5}}>O que você ganha trocando o sorvete comum pelo nosso <strong style={{color:T.ink}}>{pis.name}</strong> — por porção de {pis.portionLabel}:</div>
          <select value={pid} onChange={e=>{setPid(e.target.value);tk("Sem culpa · Trocar sabor");}} aria-label="Escolher o sabor da comparação" className="c-campo" style={{marginBottom:16}}>
            {gelatos.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
          </select>

          <div style={{display:"flex",gap:10,marginBottom:18}}>
            <div style={{flex:1,background:T.realce,border:"1px solid transparent",borderRadius:20,padding:"14px 10px",textAlign:"center"}}>
              <div className="fd" style={{fontSize:30,color:T.pistacheDark,lineHeight:1}}>−{cubos}</div>
              <div className="fb" style={{fontSize:13,color:T.inkSoft,marginTop:4,lineHeight:1.25}}>torrões de açúcar</div>
            </div>
            <div style={{flex:1,background:"#DCE7EB",border:"1px solid transparent",borderRadius:20,padding:"14px 10px",textAlign:"center"}}>
              <div className="fd" style={{fontSize:30,color:T.ink,lineHeight:1}}>+{protMais.toFixed(0)} g</div>
              <div className="fb" style={{fontSize:13,color:T.inkSoft,marginTop:4,lineHeight:1.25}}>de proteína</div>
            </div>
            <div style={{flex:1,background:"#F6E7C6",border:"1px solid transparent",borderRadius:20,padding:"14px 10px",textAlign:"center"}}>
              <div className="fd" style={{fontSize:30,color:"#6B3C12",lineHeight:1}}>{bKcal}</div>
              <div className="fb" style={{fontSize:13,color:T.inkSoft,marginTop:4,lineHeight:1.25}}>kcal por porção</div>
            </div>
          </div>

          <Linha rotulo="Açúcar adicionado (g / porção)" bento={bSug} comum={cSug} unidade="g"/>
          <Linha rotulo="Proteína (g / porção)" bento={bProt} comum={cProt} unidade="g"/>

          <Linha rotulo="Energia (kcal / porção)" bento={bKcal} comum={cKcal} unidade="kcal"/>

          <div style={{display:"flex",gap:8,marginTop:6,flexWrap:"wrap"}}>
            <button onClick={compartilhar} className="fb" style={{flex:1,minWidth:150,background:T.pistacheDark,color:"#fff",border:"none",borderRadius:999,padding:"13px 14px",fontSize:15,fontWeight:700,cursor:"pointer"}}>Compartilhar no story</button>
            <button onClick={baixar} className="fb" style={{background:"transparent",color:T.pistacheDark,border:`1px solid ${T.border}`,borderRadius:999,padding:"13px 14px",fontSize:14,cursor:"pointer"}}>Baixar imagem</button>
          </div>
          <button onClick={onDelivery} className="fb" style={{width:"100%",marginTop:10,background:T.pistacheDark,color:"#fff",border:"none",borderRadius:999,padding:"13px 14px",fontSize:15,fontWeight:600,cursor:"pointer",opacity:.94}}>Provar sem culpa — pedir agora</button>

          <div className="fb" style={{fontSize:13,color:T.inkSoft,textAlign:"center",marginTop:14,lineHeight:1.5}}>Comparativo ilustrativo. Bentô {pis.name} (porção de {pis.portionLabel}, da nossa ficha). “Comum” = sorvete de massa tradicional (média de mercado, ~21 g de açúcar/100 g), na mesma porção.</div>
        </div>
    </Folha>
  );
}

/* ========== ALIADO DA CANETA (análogos de GLP-1) ========== */

export function GLP1Modal({onClose,onSelectProduct,onTabelas,onDelivery}){
  useModal(onClose);
  // Só sabor com a alegação "sem adição de açúcares": o painel afirma isso da lista
  // inteira, e o Chocolate Dubai (0,1 g) não a tem.
  const top = PRODUCTS.filter(p=>p.category==="gelato"&&sugarClaim(p)).slice().sort((a,b)=>b.nutrition.protein-a.nutrition.protein).slice(0,6);
  const maxP = top.length?top[0].nutrition.protein:1;
  return(
    <Folha rotulo="Aliado de quem usa GLP-1" titulo="Aliado de quem usa a caneta" cor="is-rosa" onClose={onClose}>
        <div style={{padding:22}}>
          <div className="fb" style={{fontSize:15,color:T.ink,marginBottom:8,lineHeight:1.55}}>Análogos de <strong>GLP-1</strong> (como semaglutida e tirzepatida) reduzem o apetite. Comendo menos, fica difícil bater a <strong>proteína do dia</strong> — e é ela que protege a sua <strong>massa magra</strong>.</div>
          <div className="fb" style={{fontSize:15,color:T.ink,marginBottom:16,lineHeight:1.55}}>O Bentô resolve isso: <strong>muita proteína numa porção pequena</strong>, fácil de comer mesmo sem fome e <strong>sem adição de açúcares</strong>.</div>

          <div style={{display:"flex",gap:10,marginBottom:18}}>
            <div style={{flex:1,background:"#DCE7EB",border:"1px solid transparent",borderRadius:20,padding:"14px 8px",textAlign:"center"}}>
              <div className="fd" style={{fontSize:26,color:T.ink,lineHeight:1}}>até {br(maxP)} g</div>
              <div className="fb" style={{fontSize:13,color:T.inkSoft,marginTop:4,lineHeight:1.25}}>proteína / bola</div>
            </div>
            <div style={{flex:1,background:T.realce,border:"1px solid transparent",borderRadius:20,padding:"14px 8px",textAlign:"center"}}>
              <div className="fd" style={{fontSize:26,color:T.pistacheDark,lineHeight:1}}>0</div>
              <div className="fb" style={{fontSize:13,color:T.inkSoft,marginTop:4,lineHeight:1.25}}>açúcar adicionado</div>
            </div>
            <div style={{flex:1,background:"#F7DCE3",border:"1px solid transparent",borderRadius:20,padding:"14px 8px",textAlign:"center"}}>
              <div className="fd" style={{fontSize:26,color:T.ink,lineHeight:1}}>{top[0].serving} g</div>
              <div className="fb" style={{fontSize:13,color:T.inkSoft,marginTop:4,lineHeight:1.25}}>porção fácil de comer</div>
            </div>
          </div>

          <div className="fm" style={{fontSize:13,color:T.inkSoft,marginBottom:8}}>Ranking de proteína</div>
          <div style={{display:"flex",flexDirection:"column",gap:7,marginBottom:18}}>
            {top.map(p=>(
              <button key={p.id} onClick={()=>onSelectProduct(p.id)} className="hl" style={{display:"flex",alignItems:"center",gap:10,textAlign:"left",background:T.bg,border:`1px solid ${T.border}`,borderRadius:20,padding:"10px 12px",cursor:"pointer"}}>
                <ProductArt product={p} size={52}/>
                <div style={{flex:1,minWidth:0}}>
                  <div className="fd" style={{fontSize:15,color:T.ink,lineHeight:1.1,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{p.name}</div>
                  <div style={{background:"#E6EAD8",borderRadius:11,height:7,overflow:"hidden",marginTop:5}}><div style={{width:Math.round(p.nutrition.protein/maxP*100)+"%",height:"100%",background:T.pistacheDark}}/></div>
                </div>
                <div style={{textAlign:"right",flexShrink:0}}>
                  <div className="fd" style={{fontSize:16,color:T.ink,lineHeight:1}}>{br(p.nutrition.protein)} g</div>
                  <div className="fb" style={{fontSize:13,color:T.inkSoft}}>{p.portionLabel}</div>
                </div>
              </button>
            ))}
          </div>

          <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
            <button onClick={onTabelas} className="fb" style={{flex:1,minWidth:150,background:T.pistacheDark,color:"#fff",border:"none",borderRadius:999,padding:"13px 14px",fontSize:15,fontWeight:700,cursor:"pointer"}}>Ver todas as tabelas</button>
            <button onClick={onDelivery} className="fb" style={{flex:1,minWidth:150,background:T.pistacheDark,color:"#fff",border:"none",borderRadius:999,padding:"13px 14px",fontSize:15,fontWeight:700,cursor:"pointer"}}>Pedir agora</button>
          </div>

          <div style={{background:"#FBF4E6",border:"1px solid #E8D9B5",borderRadius:20,padding:"12px 14px",marginTop:14}}>
            <div className="fb" style={{fontSize:13,color:"#7A5E1C",lineHeight:1.5}}>Conteúdo informativo sobre nutrição — <strong>não é conselho médico</strong> e não substitui o acompanhamento do seu médico ou nutricionista. O uso de medicamentos deve ser sempre orientado por um profissional de saúde.</div>
          </div>
        </div>
    </Folha>
  );
}
