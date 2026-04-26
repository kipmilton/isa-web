// @ts-nocheck
import { supabase } from '@/integrations/supabase/client';

export interface SendEmailParams {
  to: string;
  subject: string;
  templateName: string;
  variables?: Record<string, any>;
  userId?: string;
  dedupKey?: string;
}

export class EmailService {
  /**
   * Sends an email via the Supabase/send-email edge function.
   * The function is idempotent when a dedupKey is provided.
   */
  static async sendEmail(params: SendEmailParams) {
    try {
      const { data, error } = await supabase.functions.invoke('send-email', {
        body: params
      });

      if (error) {
        console.error('EmailService.sendEmail error:', error);
        throw error;
      }
      return data;
    } catch (err) {
      console.error('Error invoking send-email function:', err);
      throw err;
    }
  }

  /**
   * Helper that looks up a user's email address and sends an email to them.
   */
  static async sendEmailToUser(
    userId: string,
    subject: string,
    templateName: string,
    variables: Record<string, any> = {},
    dedupKey?: string
  ) {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('email')
        .eq('id', userId)
        .limit(1);

      if (error) {
        console.error('Error fetching user profile:', error);
        throw error;
      }

      const profile = Array.isArray(data) ? data[0] : data;
      if (!profile?.email) {
        console.warn('No email found for user:', userId);
        throw new Error('email not found for user ' + userId);
      }

      return await this.sendEmail({
        to: profile.email,
        subject,
        templateName,
        variables,
        userId,
        dedupKey
      });

      return await this.sendEmail({
        to: data.email,
        subject,
        templateName,
        variables,
        userId,
        dedupKey
      });
    } catch (err) {
      console.error('EmailService.sendEmailToUser failed:', err);
      throw err;
    }
  }
}
