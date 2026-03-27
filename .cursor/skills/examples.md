# Examples

## Example Triggers

- "Use `telegram-bot-dev` skill and add a `/help` command."
- "Use `telegram-bot-dev` to debug why callback queries are ignored."
- "Apply `telegram-bot-dev` and refactor message handlers."

## Example Output (Concise)

```markdown
Changes made:
- Added `/help` command handler in `server/controller/lib/Telegram.js`.
- Reused shared reply helper for consistent formatting.
- Added guard for missing `message.text` before command parsing.

Verification:
- `/help` returns expected text in private chat.
- Unknown command now returns fallback response.

Next step:
- Add a lightweight test for command parsing edge cases.
```

## Example Debug Session

```markdown
Changes made:
- Fixed callback query branch to read `callback_query.data`.
- Added null checks before accessing nested update fields.

Verification:
- Inline button callback now reaches intended handler.
- No runtime error on non-callback updates.

Next step:
- Add logging around callback routing for faster incident diagnosis.
```
