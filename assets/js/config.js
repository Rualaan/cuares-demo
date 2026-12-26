// Conexión con Supabase. Mientras estén vacíos, la web funciona en modo demo:
// todo se guarda solo en este navegador.
// Usa la clave "publishable" (o "anon"). NUNCA pongas aquí la "secret" / "service_role".
window.CONFIG = {
  // Para volver al modo demo, deja los dos valores en "". Los de la base real son:
  //   https://bmrinblxdonpjkbekbbj.supabase.co
  //   sb_publishable_iuu6vHG2pTtkGhSprgPRvw_EwM2Muo0
  supabaseUrl: "https://bmrinblxdonpjkbekbbj.supabase.co",
  supabaseKey: "sb_publishable_iuu6vHG2pTtkGhSprgPRvw_EwM2Muo0",
  timezone: "America/Lima",
  // Cómo se envía el código a los clientes. Añade "whatsapp" cuando lo actives en Twilio: ["sms", "whatsapp"]
  codeChannels: ["sms"]
};
