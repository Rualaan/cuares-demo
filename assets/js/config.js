// Conexión con Supabase. Mientras estén vacíos, la web funciona en modo demo:
// todo se guarda solo en este navegador.
// Usa la clave "publishable" (o "anon"). NUNCA pongas aquí la "secret" / "service_role".
window.CONFIG = {
  // Para pasar a la base real, copia estos dos valores abajo:
  //   https://bmrinblxdonpjkbekbbj.supabase.co
  //   sb_publishable_iuu6vHG2pTtkGhSprgPRvw_EwM2Muo0
  supabaseUrl: "",
  supabaseKey: "",
  timezone: "America/Lima"
};
