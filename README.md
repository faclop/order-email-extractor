# Order Email Extractor

Paste customer order emails and get clean, structured data: a table you can review and a CSV you can open in any spreadsheet. Orders that are ambiguous, incomplete or inconsistent are flagged for human review. Built with TypeScript and the Claude API.

**Live demo:** [https://order-email-extractor-1.onrender.com/]  
*(The free server may take a minute to wake up.)*

![Screenshot](docs/screenshot.png)

## What it does

- Reads free-text order emails (several at once, separated by a `---` line)
- Extracts customer name, email, date, items, quantities, prices, total and currency
- Returns `null` for anything the email does not state, instead of guessing
- Flags orders that need a human look with `needs_review` and explains why in `notes`
- Verifies in code that the stated total matches the sum of the items
- Shows the results in a table (flagged rows are highlighted) and exports them as CSV

## Example

Input:

```
Hi, this is Maria Gomez (maria.gomez@example.com).
I'd like to order 3 ceramic mugs at $12 each and 2 tea towels at $8.50 each.
Please deliver before Dec 20, 2026. Total should be $53. Thanks!
```

Output:

```json
{
  "customer_name": "Maria Gomez",
  "customer_email": "maria.gomez@example.com",
  "order_date": null,
  "items": [
    { "name": "Ceramic mug", "quantity": 3, "unit_price": 12 },
    { "name": "Tea towel", "quantity": 2, "unit_price": 8.5 }
  ],
  "total": 53,
  "currency": null,
  "notes": "Please deliver before Dec 20, 2026.",
  "needs_review": false
}
```

The order date and currency are `null` because the email does not state them (a bare "$" could be several currencies).

## Orders flagged for review

Some emails cannot be turned into a reliable order automatically:

- **Ambiguous quantities**, for example "maybe 5, maybe 6". Instead of silently picking a number, the app sets `needs_review` to `true` and explains the doubt in `notes`.
- **No way to contact the customer.**
- **Questions instead of orders**, for example a customer asking for prices.
- **Inconsistent totals.** If the stated total does not match the sum of quantity × price, the order is flagged.

In the web interface these rows are highlighted, so a person can check them before anything is processed.

## How it works

1. The email text is sent to Claude together with a tool definition that describes the exact data structure expected.
2. The model is forced to answer through that tool, so the output is structured data and not free text.
3. The result is validated with Zod. If the shape is wrong, the request fails instead of saving bad data.
4. The code checks the arithmetic (totals vs. items) itself. The model interprets the text, the code verifies the numbers.
5. The browser shows the rows and builds the CSV.

## Tech stack

TypeScript, Node.js, Express, Claude API (`@anthropic-ai/sdk`), Zod.

## Safety and limits

- Up to 10 emails per request, 5000 characters each
- Rate limiting per visitor
- CSV export protects against spreadsheet formula injection (cells starting with `=`, `+`, `-` or `@`)
- The page renders results as plain text, never as HTML

## Getting started

```bash
git clone  https://github.com/faclop/order-email-extractor
cd order-email-extractor
npm install
```

Create a `.env` file in the project root:

```
ANTHROPIC_API_KEY=your_key_here
```

Run the app:

```bash
npm run dev
```

Then open http://localhost:3000.

## Project structure

```
src/
  extract.ts   Calls Claude with a tool schema, validates the result and checks totals
  server.ts    Express server and /extract route
public/
  index.html   Web interface (table, highlighting and CSV download)
```

## Current limitations

- Designed for text emails, not scanned documents or attachments
- Item names are normalized by the model, so spelling may differ from the original
- No database: results live only in the browser

## Roadmap

- Read emails directly from a mailbox
- Send results to Google Sheets
- Add automated evaluations with labeled sample emails
- Support PDF attachments