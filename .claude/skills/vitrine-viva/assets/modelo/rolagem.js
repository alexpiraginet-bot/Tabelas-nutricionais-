/* Movimento comandado pela rolagem, para o resto da página. Todo [data-rola] recebe
   --r: 0 quando acaba de entrar por baixo, .5 no meio da tela, 1 ao sair por cima.
   O CSS faz o resto: rotate: calc((var(--r, .5) - .5) * 24deg).
   É gesto de quem usa: não desliga com "Reduzir Movimento". */
let raf = 0;
const ler = () => {
  raf = 0; const vh = window.innerHeight;
  for (const e of document.querySelectorAll("[data-rola]")) {
    const r = e.getBoundingClientRect(); if (r.bottom < -vh * .3 || r.top > vh * 1.3) continue;
    e.style.setProperty("--r", Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height))).toFixed(4));
  }
};
export function ligarRolagem() {
  const pedir = () => { raf ||= requestAnimationFrame(ler); };
  addEventListener("scroll", pedir, { passive: true }); addEventListener("resize", pedir); addEventListener("load", pedir); ler();
  return () => { removeEventListener("scroll", pedir); removeEventListener("resize", pedir); removeEventListener("load", pedir); cancelAnimationFrame(raf); raf = 0; };
}
