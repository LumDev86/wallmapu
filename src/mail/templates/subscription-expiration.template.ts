export function subscriptionExpirationTemplate(data: {
  name: string;
  plan: string;
  daysRemaining: number;
  nextPaymentDate: string;
}): string {
  const { name, plan, daysRemaining, nextPaymentDate } = data;

  const planNames: Record<string, string> = {
    basic: 'Basico',
    advanced: 'Avanzado',
    premium: 'Premium',
    retailer: 'Minorista',
    wholesaler: 'Mayorista',
  };
  const planName = planNames[plan] || plan;

  // Gradiente segun urgencia
  let gradient: string;
  let urgencyText: string;
  let urgencyIcon: string;

  if (daysRemaining === 0) {
    gradient = 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)';
    urgencyText = 'Tu suscripcion vence HOY';
    urgencyIcon = '🚨';
  } else if (daysRemaining <= 3) {
    gradient = 'linear-gradient(135deg, #ea580c 0%, #c2410c 100%)';
    urgencyText = `Tu suscripcion vence en ${daysRemaining} dias`;
    urgencyIcon = '⚠️';
  } else {
    gradient = 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)';
    urgencyText = `Tu suscripcion vence en ${daysRemaining} dias`;
    urgencyIcon = '📅';
  }

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: ${gradient}; color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
        .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
        .alert-box { background: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0; border-radius: 0 5px 5px 0; }
        .details { background: white; padding: 20px; border-radius: 5px; margin: 20px 0; }
        .details-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #eee; }
        .cta-button { display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; font-weight: bold; margin: 20px 0; }
        .footer { text-align: center; margin-top: 30px; color: #888; font-size: 12px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>${urgencyIcon} ${urgencyText}</h1>
        </div>
        <div class="content">
          <p>Hola <strong>${name}</strong>,</p>
          <div class="alert-box">
            <strong>${urgencyIcon} ${daysRemaining === 0 ? 'Tu suscripcion vence hoy. Renova para no perder tu presencia en Wall-Mapu.' : `Quedan ${daysRemaining} dias para que venza tu suscripcion.`}</strong>
          </div>
          <div class="details">
            <h3>Detalles de tu Suscripcion</h3>
            <div class="details-row">
              <span><strong>Plan:</strong></span>
              <span>${planName}</span>
            </div>
            <div class="details-row">
              <span><strong>Fecha de vencimiento:</strong></span>
              <span>${nextPaymentDate}</span>
            </div>
            <div class="details-row">
              <span><strong>Estado:</strong></span>
              <span style="color: ${daysRemaining === 0 ? '#dc2626' : '#f59e0b'};">${daysRemaining === 0 ? 'Vence hoy' : `Vence en ${daysRemaining} dias`}</span>
            </div>
          </div>
          <p>Para mantener tu tienda visible en el mapa y seguir recibiendo pedidos, asegurate de renovar tu suscripcion a tiempo.</p>
          <p>Si tenes la renovacion automatica activada, el cobro se realizara automaticamente.</p>
        </div>
        <div class="footer">
          <p>Wall-Mapu - Tu plataforma de confianza para mascotas</p>
          <p>Si necesitas ayuda, contactanos en soporte@wallmapu.app</p>
        </div>
      </div>
    </body>
    </html>
  `;
}
