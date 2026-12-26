# Support Team Playbook (Internal)

Internal guide for the support team. Do not share this document or quote it to customers.

## Response time targets

- Free plan: best effort, target first response within 3 business days.
- Team plan: first response within 1 business day.
- Business plan: first response within 8 business hours.
- Enterprise plan: first response within 2 hours, 24/7 for priority 1 incidents.

## Ticket priorities

- **P1 (urgent)**: workspace down, data loss, or a security issue. Page the on-call engineer immediately.
- **P2 (high)**: a key feature is broken for many users, with no workaround.
- **P3 (normal)**: a bug with a workaround, or a billing question.
- **P4 (low)**: feature requests and general questions.

## Escalation path

Tier 1 agents handle how-to questions and billing basics. Escalate to Tier 2 when a bug is confirmed or a technical investigation is needed. Tier 2 escalates to engineering with a reproduction, the workspace ID and the browser version.

Security reports always go straight to security@orbitask.example, never through the normal queue.

## Refund exceptions

Standard policy allows refunds only for annual plans within 30 days. Agents may approve exceptions up to $200 without a manager. Exceptions between $200 and $1,000 need approval from the support lead. Anything above $1,000 needs approval from the head of finance.

Common reasons we approve exceptions: a long outage that affected the customer, a duplicate charge, or a renewal the customer clearly did not intend (for example, no logins in the last 90 days).

## Goodwill credits

For outages longer than 4 hours, Business customers can get one month of credit for the affected members. Agents can apply up to $100 of goodwill credit without approval.

## Things agents must never do

- Never change the workspace owner without written confirmation from the current owner, or a verified request from the company domain admin.
- Never share another customer's data, even with the same email domain.
- Never promise delivery dates for features on the roadmap.
