import { requestProvesAdmin } from "../services/sessionService";
import { avisarCopiaInvestimentos, conferirCopiaInvestimentos } from "../services/copiaInvestimentos";

// GET  /api/gestao/admin/conferir-investimentos -> página que o admin abre no navegador
// POST /api/gestao/admin/conferir-investimentos -> confere e destrava (só admin)
//
// A sessão do app vai no cabeçalho Authorization, que um link aberto direto não manda. Por isso o GET
// devolve só uma casca, sem dado nenhum, que lê a sessão deste aparelho e faz o POST.
const PAGINA = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Conferir investimentos</title>
<style>:root{color-scheme:light dark}body{font:16px/1.5 system-ui,sans-serif;max-width:36rem;margin:3rem auto;padding:0 1rem}h1{font-size:1.25rem}</style>
</head><body><h1>Investimentos e comentários dos charts</h1><div id="r" role="status">Conferindo. Pode levar até 1 minuto.</div>
<script>
(async()=>{
  const r=document.getElementById("r");
  const linhas=(ls)=>{r.textContent="";for(const l of ls){const p=document.createElement("p");p.textContent=l;r.append(p)}};
  try{
    const t=localStorage.getItem("empire_session_token");
    if(!t)return linhas(["Entre no app com a conta de administração neste navegador e abra este link de novo."]);
    const res=await fetch(location.pathname,{method:"POST",headers:{Authorization:"Bearer "+t}});
    const j=await res.json();
    if(!j.success)return linhas([j.error]);
    const frase={"em dia":"em dia.","destravada":"estava congelada e foi destravada agora.","ainda travada":"CONTINUA congelada.","atrasada":"está atrasada.","formula mudou":"está diferente da origem, e a fórmula da planilha foi alterada: precisa ser vista à mão."};
    linhas([...j.data.map(d=>d.aba+": "+frase[d.estado]),j.data.every(d=>d.estado==="em dia"||d.estado==="destravada")?"Pode rodar a ATUALIZAÇÃO BASE CHARTS.":"Ainda não rode a ATUALIZAÇÃO BASE CHARTS."]);
  }catch(e){linhas(["Não consegui conferir agora. Abra o link de novo em um minuto, antes de rodar a atualização."])}
})();
</script></body></html>`;

const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });

export async function adminConferirInvestimentosController(request: Request): Promise<Response> {
  if (request.method === "GET") {
    return new Response(PAGINA, {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  if (request.method !== "POST") return json({ success: false, error: "Método não aceito." }, 405);
  if (!(await requestProvesAdmin(request))) {
    return json({ success: false, error: "Só a administração pode fazer essa conferência." }, 403);
  }
  try {
    const data = await conferirCopiaInvestimentos({ reparar: true });
    await avisarCopiaInvestimentos(data);
    return json({ success: true, data });
  } catch (error) {
    console.error("[adminConferirInvestimentosController] Erro:", error);
    return json({ success: false, error: "Não consegui ler as planilhas. Tente de novo em um minuto." }, 502);
  }
}
