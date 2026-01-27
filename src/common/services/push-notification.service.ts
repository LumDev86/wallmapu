import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';

interface ExpoPushMessage {
  to: string;
  title: string;
  body: string;
  data?: Record<string, any>;
  sound?: 'default' | null;
}

interface ExpoPushTicket {
  status: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: { error?: string };
}

@Injectable()
export class PushNotificationService {
  private readonly logger = new Logger(PushNotificationService.name);
  private readonly EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

  async sendPushNotification(
    pushToken: string,
    title: string,
    body: string,
    data?: Record<string, any>,
  ): Promise<boolean> {
    if (!pushToken || !pushToken.startsWith('ExponentPushToken[')) {
      this.logger.warn(`Token invalido: ${pushToken}`);
      return false;
    }

    const message: ExpoPushMessage = {
      to: pushToken,
      title,
      body,
      data,
      sound: 'default',
    };

    try {
      const response = await axios.post<{ data: ExpoPushTicket[] }>(
        this.EXPO_PUSH_URL,
        [message],
        {
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
        },
      );

      const ticket = response.data.data[0];
      if (ticket.status === 'ok') {
        this.logger.log(`Push enviada a ${pushToken.substring(0, 30)}...`);
        return true;
      }

      this.logger.error(`Error push: ${ticket.message} (${ticket.details?.error})`);
      return false;
    } catch (error) {
      this.logger.error(`Exception enviando push: ${error.message}`);
      return false;
    }
  }
}
