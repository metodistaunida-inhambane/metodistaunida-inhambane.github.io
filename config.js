/* Configurações do site. Edite aqui. Nada neste arquivo é secreto.
   Os ADMINISTRADORES não ficam aqui: ficam no Supabase (veja setup.sql), porque só lá a regra é realmente segura. */
const CONFIG = {
  supabaseUrl:"https://byfkngtfrcemqmrcagai.supabase.co",   // cole a "Project URL" do Supabase (vazio = modo demonstração)
  supabaseKey:"sb_publishable_ddbz5t5_U18LRRl9wKxvbQ_w7ypUXqn",   // cole a chave "anon" / "publishable" (nunca a "service_role" / "secret")
  maxMB:50,         // plano grátis do Supabase: no máximo 50 MB por arquivo
  googleCalendarId:"", googleApiKey:""   // opcional: mostra também a agenda do Google (só leitura)
};

// Grupos da igreja (viram as abas). Para acrescentar um grupo, copie uma linha.
// Para um texto próprio no topo da aba, acrescente desc:"..." ao grupo.
// "completo" é o nome por extenso: aparece no topo da aba quando se entra no grupo.
const GRUPOS = [
  {id:"geral", nome:"Geral", desc:"Informações gerais da igreja."},
  {id:"jmu",   nome:"JMU",  completo:"Jovens Metodistas Unidos"},
  {id:"jamu",  nome:"JAMU", completo:"Jovens Adultos Metodistas Unidos"},
  {id:"hmu",   nome:"HMU",  completo:"Homens Metodistas Unidos"},
  {id:"mmu",   nome:"MMU",  completo:"Mulheres Metodistas Unidas"}
];
