export const resetPasswordTemplate = ({
  token,
}: {
  token: string;
}) => `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Restablecer contraseña</title>
  <style>
    body { font-family: Arial, sans-serif; background-color: #f7f7f7; padding: 20px; }
    .container { max-width: 500px; margin: 0 auto; background: #fff; padding: 30px; border-radius: 8px; }
    .title { font-size: 22px; font-weight: bold; color: #333; }
    .token-box {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 20px;
      border-radius: 10px;
      text-align: center;
      margin: 20px 0;
      word-break: break-all;
    }
    .token-label { font-size: 14px; opacity: 0.9; margin-bottom: 8px; }
    .token-value { font-size: 14px; font-weight: bold; font-family: monospace; letter-spacing: 1px; }
    .instructions { background: #f0f4ff; border-left: 4px solid #667eea; padding: 15px; margin: 20px 0; border-radius: 0 5px 5px 0; }
  </style>
</head>
<body>
  <div class="container">
    <p class="title">Restablecer contraseña</p>

    <p>Recibimos una solicitud para restablecer tu contraseña en Wall-Mapu.</p>

    <div class="token-box">
      <div class="token-label">Tu código de recuperación:</div>
      <div class="token-value">${token}</div>
    </div>

    <div class="instructions">
      <strong>¿Cómo usarlo?</strong>
      <ol style="margin: 8px 0 0 0; padding-left: 20px;">
        <li>Abrí la app Wall-Mapu</li>
        <li>En la pantalla de restablecer contraseña, pegá el código de arriba</li>
        <li>Ingresá tu nueva contraseña</li>
      </ol>
    </div>

    <p style="margin-top: 30px; color: #777; font-size: 13px;">
      Este código expira en 1 hora. Si no solicitaste este cambio, podés ignorar este mensaje.
    </p>
  </div>
</body>
</html>
`;
