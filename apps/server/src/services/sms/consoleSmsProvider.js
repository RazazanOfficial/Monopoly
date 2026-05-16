import { color } from '../../utils/terminal.js';

export function createConsoleSmsProvider(options = {}) {
  const logger = options.logger || console;

  return {
    name: 'console',
    async sendOtp({ phoneNumber, code, purpose }) {
      logger.log(color.yellow('[sms] Development OTP generated. Replace provider before production.'));

      const rows = [
        { item: 'provider', value: 'console' },
        { item: 'phoneNumber', value: phoneNumber },
        { item: 'purpose', value: purpose },
        { item: 'code', value: code },
      ];

      if (typeof logger.table === 'function') {
        logger.table(rows);
      } else {
        logger.log(`[sms] otp ${purpose} ${phoneNumber}: ${code}`);
      }

      return { ok: true, provider: 'console' };
    },
  };
}
