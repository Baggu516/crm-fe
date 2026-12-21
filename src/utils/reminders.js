import { formatDay } from "./format.js";

export function reminderStatusLabel(status) {
  if (status === "SENT") return "Sent";
  if (status === "FAILED") return "Failed";
  if (status === "PENDING") return "Sending";
  if (status === "SKIPPED") return "Not sent";
  if (status === "WAITING") return "Waiting";
  if (status === "UPCOMING") return "Upcoming";
  if (status === "OFF") return "Off";
  if (status === "NOT_NEEDED") return "Not needed";
  if (status === "NO_RESULT") return "No result";
  return status;
}

export function reminderResultText(row) {
  if (row.status === "SENT") {
    return `Email sent to ${row.recipientEmail}${row.sentAt ? ` on ${formatDay(row.sentAt)}` : ""}.`;
  }
  if (row.status === "FAILED") {
    if (row.skipReason === "missing_counterparty_email") {
      return "Email did not go out, because this person had no email.";
    }
    if (row.skipReason === "aws_not_configured") {
      return "Email did not go out, because outgoing mail was not set up.";
    }
    return "Email did not go out. You can try again.";
  }
  if (row.status === "PENDING") {
    return "Hisab started sending this email. Check again in a minute.";
  }
  if (row.status === "WAITING") {
    if (row.canSend) return "The reminder time has passed, and no result is saved yet. You can send it now.";
    if (row.timeReached) return "The reminder time has passed. No result is saved yet.";
    return row.reminderTime
      ? `Waiting for ${row.reminderTime} India time. After that, this list will say whether the email went out.`
      : "Waiting for the reminder time.";
  }
  if (row.status === "UPCOMING") return "This due date has not arrived yet.";
  if (row.status === "OFF") return "Email reminders are off for this loan.";
  if (row.status === "NOT_NEEDED") return "No email needed, because this installment is already paid.";
  if (row.status === "NO_RESULT") return "No email result was saved for this due date.";
  const reasons = {
    no_unpaid_due_today: "No email that day, because nothing unpaid was due.",
    reminders_disabled: "No email that day, because reminders were off.",
    not_eligible: "No email that day, because this loan was not open for reminders.",
    before_window: "No email that day, because the reminder days had not started.",
    after_window: "No email that day, because the reminder days had ended.",
    missing_counterparty_email: "No email that day, because this person had no email.",
    aws_not_configured: "No email that day, because outgoing mail was not set up.",
  };
  return reasons[row.skipReason] || "No email was sent that day.";
}
