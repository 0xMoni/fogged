import { SchedulerClient, CreateScheduleCommand, DeleteScheduleCommand } from "@aws-sdk/client-scheduler";
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";

export interface Notifier {
  telegram(chatId: number, text: string): Promise<void>;
  email(to: string, subject: string, text: string): Promise<void>;
}

export interface Scheduler {
  /** Replace any pending reminders for this case with these times. */
  set(caseId: string, times: string[]): Promise<void>;
}

export function liveNotifier(token = process.env.TELEGRAM_BOT_TOKEN, from = process.env.SES_FROM): Notifier {
  const ses = new SESv2Client({});
  return {
    async telegram(chatId, text) {
      if (!token) return console.warn("TELEGRAM_BOT_TOKEN not set, skipping message");
      const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
      });
      if (!res.ok) throw new Error(`telegram ${res.status}: ${await res.text()}`);
    },
    async email(to, subject, text) {
      if (!from) return console.warn("SES_FROM not set, skipping email");
      await ses.send(
        new SendEmailCommand({
          FromEmailAddress: from,
          Destination: { ToAddresses: [to] },
          Content: { Simple: { Subject: { Data: subject }, Body: { Text: { Data: text } } } },
        }),
      );
    },
  };
}

// EventBridge Scheduler: one-time schedules named fogged-<case>-<n>, deleted after they fire
export function eventBridgeScheduler(
  targetArn = process.env.REMINDER_FUNCTION_ARN!,
  roleArn = process.env.SCHEDULER_ROLE_ARN!,
  group = process.env.SCHEDULE_GROUP ?? "default",
): Scheduler {
  const client = new SchedulerClient({});
  const name = (caseId: string, n: number) => `fogged-${caseId}-${n}`;
  return {
    async set(caseId, times) {
      for (let n = 0; n < 2; n++) {
        await client.send(new DeleteScheduleCommand({ Name: name(caseId, n), GroupName: group })).catch(() => {});
      }
      for (const [n, at] of times.entries()) {
        await client.send(
          new CreateScheduleCommand({
            Name: name(caseId, n),
            GroupName: group,
            ScheduleExpression: `at(${at.slice(0, 19)})`,
            ScheduleExpressionTimezone: "UTC",
            FlexibleTimeWindow: { Mode: "OFF" },
            ActionAfterCompletion: "DELETE",
            Target: { Arn: targetArn, RoleArn: roleArn, Input: JSON.stringify({ caseId }) },
          }),
        );
      }
    },
  };
}

// local stand-in for EventBridge Scheduler
export function timerScheduler(fire: (caseId: string) => Promise<void>): Scheduler {
  const timers = new Map<string, NodeJS.Timeout[]>();
  return {
    async set(caseId, times) {
      timers.get(caseId)?.forEach(clearTimeout);
      timers.set(
        caseId,
        times.map((at) => setTimeout(() => void fire(caseId).catch(console.error), Math.max(0, Date.parse(at) - Date.now()))),
      );
    },
  };
}
