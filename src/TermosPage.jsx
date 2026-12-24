// Termos de Uso & Direitos Autorais. Carregada sob demanda quando a URL traz ?termos.
import { ArrowLeft } from "lucide-react";

export default function TermosPage(){
  // Data da última mudança no texto (não a de hoje): troque ao mexer nele.
  const ATUALIZADO="09/08/2026";
  return(
    <div className="c-campos" style={{minHeight:"100dvh"}}>
      <header className="n-cor is-pist" style={{padding:"16px 20px 44px"}}>
        <div style={{maxWidth:680,margin:"0 auto"}}>
          <a href="/" className="c-volta"><ArrowLeft size={17}/>Voltar ao site</a>
          <h1 className="c-h1" style={{fontSize:"clamp(40px,6vw,68px)",margin:"28px 0 14px"}}>Termos de Uso & Direitos Autorais</h1>
          <p style={{margin:0,fontSize:16,color:"var(--vt-suave)"}}>Texto de {ATUALIZADO}</p>
        </div>
      </header>
      <main className="c-legal">
        <h2>1. Titularidade</h2>
        <p>Este site (<strong>bentogelateria.com</strong>), incluindo seu código-fonte, layout, design, textos, imagens, ilustrações, identidade visual, marca e demais elementos, é de propriedade exclusiva da <strong>ABB Gelateria Ltda</strong> (nome fantasia Bentô Gelatos), CNPJ 61.590.463/0001-45, Vitória — ES.</p>

        <h2>2. Proteção legal</h2>
        <p>Todo o conteúdo é protegido pela <strong>Lei nº 9.610/1998</strong> (Direitos Autorais) e pela <strong>Lei nº 9.279/1996</strong> (Propriedade Industrial). A marca "Bentô Gelatos" e seus sinais distintivos são de uso exclusivo da titular.</p>

        <h2>3. Usos proibidos</h2>
        <p>É expressamente proibido, sem autorização prévia e por escrito da titular: copiar, reproduzir, clonar, espelhar, distribuir, modificar ou criar obras derivadas do site, total ou parcialmente; extrair seu código, design ou conteúdo por meios manuais ou automatizados (scraping); e usar a marca, o nome ou a identidade visual de forma que cause confusão com a Bentô Gelatos.</p>

        <h2>4. Uso permitido</h2>
        <p>Você pode acessar e navegar livremente pelo site para fins pessoais e informativos, compartilhar os links das nossas páginas e utilizar os canais de contato e pedido (nossa plataforma de pedidos, iFood, WhatsApp) para os fins a que se destinam.</p>

        <h2>5. Violações e providências</h2>
        <p>Identificada cópia ou uso indevido, a titular poderá adotar as medidas cabíveis, incluindo notificação extrajudicial, pedidos de remoção (DMCA/notice-and-takedown) junto a provedores e plataformas, e as ações cíveis e criminais previstas em lei. Denúncias e solicitações: <strong>bentogelateria@gmail.com</strong>.</p>

        <h2>6. Isenção</h2>
        <p>As informações nutricionais e de produtos são apresentadas de boa-fé e podem ser ajustadas sem aviso. Em caso de divergência, prevalecem as informações do rótulo oficial do produto.</p>

        <p style={{marginTop:40,fontSize:15,color:"#5E6353"}}>© {new Date().getFullYear()} ABB Gelateria Ltda · bentogelateria.com · Vitória — ES · Todos os direitos reservados.</p>
      </main>
    </div>
  );
}
