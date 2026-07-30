import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { verifyEmailTemplate } from './templates/verify-email.template';
import { resetPasswordTemplate } from './templates/reset-password.template';
import { subscriptionExpirationTemplate } from './templates/subscription-expiration.template';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: nodemailer.Transporter;
  private from: string;

  constructor(private configService: ConfigService) {
    this.from = this.configService.get<string>('mail.from') ?? 'Wall-Mapu <up1arenanotification@gmail.com>';

    this.transporter = nodemailer.createTransport({
      host: this.configService.get<string>('mail.host') ?? 'smtp.gmail.com',
      port: this.configService.get<number>('mail.port') ?? 587,
      secure: false,
      auth: {
        user: this.configService.get<string>('mail.user'),
        pass: this.configService.get<string>('mail.pass'),
      },
    });

    this.logger.log('✅ Mail service initialized with Gmail SMTP');
  }

  async sendMail(to: string, subject: string, html: string) {
    try {
      this.logger.log(`📧 Sending email to ${to}: ${subject}`);

      const info = await this.transporter.sendMail({
        from: this.from,
        to,
        subject,
        html,
      });

      this.logger.log(`✅ Email sent successfully. MessageId: ${info.messageId}`);
      return info;
    } catch (error) {
      this.logger.error(`❌ Exception sending email: ${error.message}`);
      throw new InternalServerErrorException('Error al enviar correo');
    }
  }

  async sendVerifyEmail(data: { to: string; name: string; verificationUrl: string }) {
    const html = verifyEmailTemplate({
      name: data.name,
      verificationUrl: data.verificationUrl,
    });
    await this.sendMail(data.to, 'Verificá tu correo', html);
  }

  async sendResetPasswordEmail(data: { to: string; token: string }) {
    const html = resetPasswordTemplate({
      token: data.token,
    });
    await this.sendMail(data.to, 'Restablecé tu contraseña - Wall-Mapu', html);
  }

  async sendWelcomeEmail(data: { to: string; name: string }) {
    const html = this.welcomeEmailTemplate(data.name);
    await this.sendMail(data.to, '🐾 ¡Bienvenido a wallmapu!', html);
  }

  async sendSubscriptionPaymentEmail(data: {
    to: string;
    name: string;
    plan: string;
    amount: number;
  }) {
    const html = this.subscriptionPaymentTemplate(data.name, data.plan, data.amount);
    await this.sendMail(data.to, '✅ Pago de Suscripción Confirmado - wallmapu', html);
  }

  async sendShopCodeEmail(data: {
    to: string;
    ownerName: string;
    shopName: string;
    shopCode: string;
  }) {
    const html = this.shopCodeTemplate(data.ownerName, data.shopName, data.shopCode);
    await this.sendMail(data.to, `🏪 Tu Código de Tienda: ${data.shopCode} - wallmapu`, html);
  }

  async sendOrderConfirmationEmail(data: {
    to: string;
    name: string;
    orderId: string;
    totalAmount: number;
    itemsCount: number;
  }) {
    const html = this.orderConfirmationTemplate(
      data.name,
      data.orderId,
      data.totalAmount,
      data.itemsCount,
    );
    await this.sendMail(
      data.to,
      `🛒 Pedido Confirmado #${data.orderId.substring(0, 8).toUpperCase()} - wallmapu`,
      html,
    );
  }

  async sendSubscriptionExpirationEmail(data: {
    to: string;
    name: string;
    plan: string;
    daysRemaining: number;
    nextPaymentDate: string;
  }) {
    const html = subscriptionExpirationTemplate({
      name: data.name,
      plan: data.plan,
      daysRemaining: data.daysRemaining,
      nextPaymentDate: data.nextPaymentDate,
    });

    const subject = data.daysRemaining === 0
      ? '🚨 Tu suscripcion vence HOY - wallmapu'
      : `⚠️ Tu suscripcion vence en ${data.daysRemaining} dias - wallmapu`;

    await this.sendMail(data.to, subject, html);
  }

  private welcomeEmailTemplate(name: string): string {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .footer { text-align: center; margin-top: 30px; color: #888; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🐾 ¡Bienvenido a wallmapu!</h1>
          </div>
          <div class="content">
            <p>Hola <strong>${name}</strong>,</p>
            <p>¡Gracias por registrarte en wallmapu! Estamos emocionados de tenerte con nosotros.</p>
            <p>Con wallmapu puedes:</p>
            <ul>
              <li>🗺️ Encontrar tiendas de mascotas cerca de ti</li>
              <li>🛒 Descubrir productos para tu mascota</li>
              <li>💼 Si tienes una tienda, promocionarla en nuestra plataforma</li>
            </ul>
            <p>¡Comienza a explorar ahora!</p>
          </div>
          <div class="footer">
            <p>wallmapu - Tu plataforma de confianza para mascotas 🐾</p>
            <p>Si tienes alguna pregunta, contáctanos en soporte@wallmapu.app</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  private subscriptionPaymentTemplate(name: string, plan: string, amount: number): string {
    const planName = plan === 'retailer' ? 'Minorista' : 'Mayorista';
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .success-box { background: #d1fae5; border-left: 4px solid #10b981; padding: 15px; margin: 20px 0; }
          .details { background: white; padding: 20px; border-radius: 5px; margin: 20px 0; }
          .details-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #eee; }
          .footer { text-align: center; margin-top: 30px; color: #888; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>✅ ¡Pago Confirmado!</h1>
          </div>
          <div class="content">
            <p>Hola <strong>${name}</strong>,</p>
            <div class="success-box">
              <strong>✅ Tu pago ha sido procesado exitosamente</strong>
            </div>
            <p>Gracias por suscribirte al plan <strong>${planName}</strong> de wallmapu.</p>
            <div class="details">
              <h3>📋 Detalles de la Suscripción</h3>
              <div class="details-row">
                <span><strong>Plan:</strong></span>
                <span>${planName}</span>
              </div>
              <div class="details-row">
                <span><strong>Monto:</strong></span>
                <span>$${amount.toLocaleString('es-AR')} ARS</span>
              </div>
              <div class="details-row">
                <span><strong>Estado:</strong></span>
                <span style="color: #10b981;">Activo</span>
              </div>
            </div>
            <p>Tu tienda ahora está visible en el mapa de wallmapu y los usuarios podrán encontrarte fácilmente.</p>
          </div>
          <div class="footer">
            <p>wallmapu - Tu plataforma de confianza para mascotas 🐾</p>
            <p>¿Necesitas ayuda? Contáctanos en soporte@wallmapu.app</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  private shopCodeTemplate(ownerName: string, shopName: string, shopCode: string): string {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .code-box { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; border-radius: 10px; text-align: center; margin: 25px 0; }
          .code { font-size: 36px; font-weight: bold; letter-spacing: 4px; margin: 10px 0; }
          .code-label { font-size: 14px; opacity: 0.9; }
          .info-box { background: #e0e7ff; border-left: 4px solid #667eea; padding: 15px; margin: 20px 0; border-radius: 0 5px 5px 0; }
          .footer { text-align: center; margin-top: 30px; color: #888; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🏪 ¡Tu Tienda está Activa!</h1>
          </div>
          <div class="content">
            <p>Hola <strong>${ownerName}</strong>,</p>
            <p>¡Felicitaciones! Tu tienda <strong>"${shopName}"</strong> ahora está activa en wallmapu.</p>

            <div class="code-box">
              <div class="code-label">Tu Código Único de Tienda</div>
              <div class="code">${shopCode}</div>
              <div class="code-label">Guarda este código, es único e intransferible</div>
            </div>

            <div class="info-box">
              <strong>📌 ¿Para qué sirve este código?</strong>
              <ul style="margin: 10px 0 0 0; padding-left: 20px;">
                <li>Identifica de forma única tu tienda en wallmapu</li>
                <li>Los clientes pueden buscarte usando este código</li>
                <li>Lo necesitarás para soporte técnico</li>
              </ul>
            </div>

            <p>Tu tienda ya es visible en el mapa y los usuarios pueden encontrarte. ¡Mucho éxito con tu negocio!</p>
          </div>
          <div class="footer">
            <p>wallmapu - Tu plataforma de confianza para mascotas 🐾</p>
            <p>¿Necesitas ayuda? Contáctanos en soporte@wallmapu.app</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  private orderConfirmationTemplate(
    name: string,
    orderId: string,
    totalAmount: number,
    itemsCount: number,
  ): string {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .success-box { background: #d1fae5; border-left: 4px solid #10b981; padding: 15px; margin: 20px 0; }
          .details { background: white; padding: 20px; border-radius: 5px; margin: 20px 0; }
          .details-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #eee; }
          .total { font-size: 20px; font-weight: bold; color: #667eea; padding-top: 15px; }
          .footer { text-align: center; margin-top: 30px; color: #888; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🛒 ¡Pedido Confirmado!</h1>
          </div>
          <div class="content">
            <p>Hola <strong>${name}</strong>,</p>
            <div class="success-box">
              <strong>✅ Tu pedido ha sido confirmado y está en proceso</strong>
            </div>
            <p>Gracias por tu compra en wallmapu. Hemos recibido tu orden y la estamos procesando.</p>
            <div class="details">
              <h3>📋 Detalles del Pedido</h3>
              <div class="details-row">
                <span><strong>Número de Orden:</strong></span>
                <span>#${orderId.substring(0, 8).toUpperCase()}</span>
              </div>
              <div class="details-row">
                <span><strong>Productos:</strong></span>
                <span>${itemsCount} ${itemsCount === 1 ? 'artículo' : 'artículos'}</span>
              </div>
              <div class="details-row" style="border-bottom: none;">
                <span class="total">Total:</span>
                <span class="total">$${totalAmount.toLocaleString('es-AR')} ARS</span>
              </div>
            </div>
            <p>El vendedor se pondrá en contacto contigo pronto para coordinar la entrega.</p>
          </div>
          <div class="footer">
            <p>wallmapu - Tu plataforma de confianza para mascotas 🐾</p>
            <p>¿Tienes preguntas? Contáctanos en soporte@wallmapu.app</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }
}
