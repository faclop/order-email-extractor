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
});

export type Order = z.infer<typeof OrderSchema>;

export async function extractOrder(emailText: string): Promise<Order> {
  const response = await client.messages.create({
    model: "claude-haiku-5-5",
    max_tokens: 1024,
    system:
      "Extract the order data from the customer email. " +
      "Use null for anything the email does not state. Never guess or invent values.",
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
          },
          required: [
            "customer_name",
            "customer_email",
            "order_date",
            "items",
            "total",
            "currency",
            "notes",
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
  return OrderSchema.parse(block.input);
}