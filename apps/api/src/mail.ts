import nodemailer from "nodemailer";

export type MailConfig =
  | { type: "mailpit"; host: string; port: number; from: string }
  | { type: "brevo"; apiKey: string; from: string };

type Mail = { to: string; subject: string; text: string };

export function createMailTransport(config: MailConfig | undefined, request: typeof fetch = fetch) {
  if (!config) return undefined;
  if (config.type === "mailpit") {
    const transport = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: false,
      connectionTimeout: 4_000,
      greetingTimeout: 4_000,
      socketTimeout: 5_000,
      disableFileAccess: true,
      disableUrlAccess: true,
    });
    return async (mail: Mail) => {
      await transport.sendMail({ from: config.from, ...mail });
    };
  }

  return async (mail: Mail) => {
    try {
      const response = await request("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": config.apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          sender: { name: "UBook", email: config.from },
          to: [{ email: mail.to, contactPixelTrackingConsent: false }],
          subject: mail.subject,
          textContent: mail.text,
        }),
        redirect: "error",
        signal: AbortSignal.timeout(5_000),
      });
      void response.body?.cancel().catch(() => undefined);
      if (response.status === 201) return;
    } catch {
      // Detaliile erorilor furnizorului pot conține date despre expediere.
    }
    throw new Error("Furnizorul de e-mail nu a acceptat mesajul.");
  };
}
