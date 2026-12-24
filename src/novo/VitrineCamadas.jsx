/* As camadas da vitrine arrastável e a fila de miniaturas, iguais nos picolés
   e nos shakes. Quem move tudo é useVitrine (vitrine.js). */
import { ChevronLeft, ChevronRight } from "lucide-react";

/* Duas peças fora de foco, bem perto da câmera: [x em meia tela, y no celular, y
   no computador (em altura do produto), tamanho]. No computador a da esquerda
   sobe, para não passar por cima do texto. */
const PERTO = [[-1.08, .3, -.02, .42], [.98, -.47, -.4, .36]];

/* `mostra(k)`: se as imagens do item k já podem ser pedidas. `camera`: outro
   lugar para as duas peças fora de foco. */
export function Palco({ lista, medida, imagem, foto = imagem, mostra, medidaFoto: [larg, alt], urgente = false, camera = PERTO }) {
  return (
    <div className="n-vit-palco" aria-hidden="true">
      {lista.map((x, k) => (
        <div key={x.id} data-k={k} data-tipo="palavra" className="n-vit-palavra">
          <span style={mostra(k) ? { backgroundImage: `url(${imagem(`${x.id}-textura`)})` } : undefined}>{x.palavra}</span>
        </div>
      ))}
      {lista.map((x, k) => x.pecas.map(([arq, px, py, tam, prof, giro], j) => (
        <i key={x.id + arq} data-k={k} data-tipo="peca" data-pos={[px, py, prof, giro].join()} className={"n-vit-peca" + (prof > 1 ? " is-frente" : "")} style={{ "--tam": tam, "--boia": `${5.5 + ((j * 7) % 5) * .7}s`, "--atraso": `${-j * 1.3}s` }}>
          {mostra(k) && <img src={imagem(arq)} alt="" width="300" height="300" decoding="async" draggable="false" />}
        </i>
      )))}
      <div ref={medida} className="n-vit-produto is-medida" />
      {lista.map((x, k) => (
        <div key={x.id} data-k={k} data-tipo="produto" className="n-vit-produto">
          {mostra(k) && <img src={foto(x.id)} alt="" width={larg} height={alt} decoding={urgente && k === 0 ? "sync" : "async"} fetchpriority={urgente && k === 0 ? "high" : undefined} draggable="false" />}
        </div>
      ))}
      {lista.map((x, k) => camera.map(([px, py, pyPc, tam], j) => (
        <i key={x.id + j} data-k={k} data-tipo="perto" data-pos={[px, py, 1.7, j ? 20 : -16, pyPc].join()} className="n-vit-peca is-frente is-foco" style={{ "--tam": tam, "--boia": "8s", "--atraso": `${-j * 3}s` }}>
          {mostra(k) && <img src={imagem(`${x.perto[j]}-perto`)} alt="" width="260" height="260" decoding="async" draggable="false" />}
        </i>
      )))}
    </div>
  );
}

export function Fila({ lista, ativo, rotulo, item, mudar, escolher, mini, mostra, dica }) {
  return (
    <div className="n-vit-fila" role="group" aria-label={rotulo}>
      <button type="button" className="n-icone" onClick={() => mudar(-1)} aria-label={`${item} anterior`}><ChevronLeft size={22} aria-hidden="true" /></button>
      {lista.map((x, k) => (
        <button key={x.id} type="button" className={"n-vit-mini" + (k === ativo ? " is-ativa" : "")} aria-label={x.nome} aria-current={k === ativo ? "true" : undefined} onClick={() => escolher(k)}>
          {mostra && <img src={mini(x.id)} alt="" loading="lazy" decoding="async" draggable="false" />}
        </button>
      ))}
      <button type="button" className="n-icone" onClick={() => mudar(1)} aria-label={`Próximo ${item.toLowerCase()}`}><ChevronRight size={22} aria-hidden="true" /></button>
      <p>{dica}</p>
    </div>
  );
}
