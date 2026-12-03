/* Home de bentogelateria.com: o site novo montado pela entrada principal
   (index.html → src/main.jsx). Quem decide entre esta home e o site clássico é
   o script data-rota-home do index.html.

   A contagem de acessos da Vercel vem aqui porque, no site clássico, ela mora
   no App.jsx: sem isto a home nova ficaria fora das métricas. */
import { Analytics } from "@vercel/analytics/react";
import "./novo.css";
import Novo from "./Novo.jsx";

export default function Home() {
  return (
    <>
      <Novo />
      <Analytics />
    </>
  );
}
