import "dotenv/config";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";

const client = new Anthropic();

export const OrderSchema = z.object({
  customer_name: z.string().nullable(),
  customer_email: z.string().nullable(),
  order_date: z.string().nullable(),
  items: z.array(
    z.object({
      name: z.string(),
      quantity: z.number(),
      unit_price: z.number().nullable(),
    }),
  ),
  total: z.number().nullable(),
  currency: z.string().nullable(),
  notes: z.string().nullable(),
  needs_review: z.boolean(),
});

export type Order = z.infer<typeof OrderSchema>;

export async function extractOrder(emailText: string): Promise<Order> {
  const response = await client.messages.create({
    model: "claude-haiku-5-5",
    max_tokens: 1024,
    system:
      "Extract the order data from the customer email. " +
      "Use null for anything the email does not state. Never guess or invent values. " +
      "Set needs_review to true ONLY when the items, quantities or prices are uncertain or ambiguous " +
      "(for example 'maybe 5, maybe 6'), when the email gives no way to contact the customer, " +
      "or when the customer is asking a question instead of placing an order. " +
      "A missing order date, currency or delivery address is normal and is NOT a reason to set needs_review. " +
      "Keep notes short: only delivery requests and the reason for needs_review. " +
      "Do not do arithmetic checks in the notes."+
      "List each product only once. If its quantity is a range or uncertain, " +
      "use a single item with the lowest quantity and explain the doubt in notes. " ,
    tools: [
      {
        name: "save_order",
        description: "Save the structured order extracted from the email.",
        input_schema: {
          type: "object",
          properties: {
            customer_name: { type: ["string", "null"] },
            customer_email: { type: ["string", "null"] },
            order_date: {
              type: ["string", "null"],
              description: "ISO date YYYY-MM-DD, only if the email states it",
            },
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  quantity: { type: "number" },
                  unit_price: { type: ["number", "null"] },
                },
                required: ["name", "quantity", "unit_price"],
              },
            },
            total: { type: ["number", "null"] },
            currency: { type: ["string", "null"], description: "e.g. USD" },
            notes: { type: ["string", "null"] },
            needs_review: {
                type: "boolean",
                description:
                  "true if any value is ambiguous or something needed to fulfill the order is missing",
              },
          },
          required: [
            "customer_name",
            "customer_email",
            "order_date",
            "items",
            "total",
            "currency",
            "notes",
            "needs_review",
          ],
        },
      },
    ],
    tool_choice: { type: "tool", name: "save_order" },
    messages: [{ role: "user", content: emailText }],
  });

  const block = response.content.find((b) => b.type === "tool_use");
  if (!block || block.type !== "tool_use") {
    throw new Error("The model did not return structured data");
  }
  const order = OrderSchema.parse(block.input);

  // Validación determinística: el total debe coincidir con la suma de los ítems
  if (order.total !== null && order.items.every((i) => i.unit_price !== null)) {
    const sum = order.items.reduce((acc, i) => acc + i.quantity * (i.unit_price as number), 0);
    if (Math.abs(sum - order.total) > 0.01) {
      order.needs_review = true;
      order.notes = [order.notes, `Total ${order.total} does not match the sum of items (${sum}).`]
        .filter(Boolean)
        .join(" ");
    }
  }

  return order;
}