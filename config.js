/* Configurações do site. Edite aqui. Nada neste arquivo é secreto.
   Os ADMINISTRADORES não ficam aqui: ficam no Supabase (veja setup.sql), porque só lá a regra é realmente segura. */
const CONFIG = {
  supabaseUrl:"https://byfkngtfrcemqmrcagai.supabase.co/rest/v1/",   // cole a "Project URL" do Supabase (vazio = modo demonstração)
  supabaseKey:"",   // cole a chave "anon" / "publishable" (nunca a "service_role" / "secret")
  maxMB:50,         // plano grátis do Supabase: no máximo 50 MB por arquivo
  googleCalendarId:"", googleApiKey:""   // opcional: mostra também a agenda do Google (só leitura)
};

// Grupos da igreja (viram as abas). Para acrescentar um grupo, copie uma linha.
// Para um texto próprio no topo da aba, acrescente desc:"..." ao grupo.
const GRUPOS = [
  {id:"geral", nome:"Geral", desc:"Informações gerais da igreja."},
  {id:"jmu",   nome:"JMU"},
  {id:"jamu",  nome:"JAMU"},
  {id:"hmu",   nome:"HMU"},
  {id:"mmu",   nome:"MMU"}
];
