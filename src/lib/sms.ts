/**
 * Server-side SMS delivery utility for SaathSure
 * Gracefully handles missing or present Twilio credentials.
 */

export interface SendInviteSmsOptions {
  to: string;
  guardianName: string;
  userName: string;
  inviteUrl: string;
}

export interface SendSmsResult {
  sent: boolean;
  provider: "twilio" | "none";
  error?: string;
  messageSid?: string;
}

/**
 * Checks if Twilio credentials exist in environment variables.
 */
export function hasTwilioCredentials(): boolean {
  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const fromNumber = process.env.TWILIO_PHONE_NUMBER?.trim();

  return Boolean(accountSid && authToken && fromNumber);
}

/**
 * Dispatches an emergency guardian invite SMS via Twilio if configured.
 * Never throws or crashes if Twilio credentials are missing or invalid.
 */
export async function sendGuardianInviteSms({
  to,
  guardianName,
  userName,
  inviteUrl,
}: SendInviteSmsOptions): Promise<SendSmsResult> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const fromNumber = process.env.TWILIO_PHONE_NUMBER?.trim();

  // If credentials are not present, return safe fallback
  if (!accountSid || !authToken || !fromNumber) {
    console.log(
      `[SMS] Twilio credentials missing in .env. Falling back to WhatsApp / direct invite link.`
    );
    return {
      sent: false,
      provider: "none",
      error: "Twilio credentials not configured in .env",
    };
  }

  try {
    const auth = Buffer.from(`${accountSid}:${authToken}`).toString("base64");
    const messageBody = `Hi ${guardianName}, ${userName} has chosen you as their emergency guardian on SaathSure. You will receive live alerts if they ever need help. Tap to accept or decline: ${inviteUrl}`;

    const formData = new URLSearchParams();
    formData.append("To", to);
    formData.append("From", fromNumber);
    formData.append("Body", messageBody);

    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formData.toString(),
      }
    );

    const data = await res.json().catch(() => ({}));

    if (res.ok) {
      console.log(`[SMS:Twilio] Invite successfully dispatched to ${to} (SID: ${data.sid})`);
      return {
        sent: true,
        provider: "twilio",
        messageSid: data.sid,
      };
    } else {
      console.warn(`[SMS:Twilio] Failed to deliver SMS:`, data.message || "Unknown Twilio error");
      return {
        sent: false,
        provider: "twilio",
        error: data.message || "Twilio delivery failed",
      };
    }
  } catch (err: any) {
    console.error(`[SMS:Twilio] Unexpected delivery exception:`, err?.message || err);
    return {
      sent: false,
      provider: "twilio",
      error: err?.message || "Internal network error delivering SMS",
    };
  }
}
