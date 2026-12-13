import { extractOrder } from "./extract.js";

const email = `Hi, this is Maria Gomez (maria.gomez@example.com).
I'd like to order 3 ceramic mugs at $12 each and 2 tea towels at $8.50 each.
Please deliver before Dec 20, 2026. Total should be $53. Thanks!`;

console.log(JSON.stringify(await extractOrder(email), null, 2));