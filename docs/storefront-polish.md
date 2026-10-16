# Shop, chat and gift update

The three pages use quieter backgrounds, restrained motion and consistent spacing. Gift results show larger product images and the backend's recommendation reasons. Chat preserves message line breaks, labels the composer, supports keyboard history selection and highlights the current conversation. Shop provides real rating/price sorting, debounced search and recoverable loading errors.

## Backend contracts

- Gift recommendations call `gift-finder` with the recipient, age, relationship, occasion, interests, notes and string budget bounds, matching `ISA-APP04/ISA-APP01`. Success requires `success: true` and a products array. Empty results stay empty; errors retain questionnaire answers. No arbitrary catalog or over-budget fallback remains.
- Gift budgets match the app: below 1,000 (maximum 999.99), 1,000–5,000, 5,000–10,000, 10,000–30,000, 30,000–100,000 and 100,000+ (service maximum 10,000,000), in KSh per item.
- Gift comparison uses `gpt-shopping` with the reviewed product names, prices and reasons. Selected gifts are saved through `OrderService.addToCart` before opening the existing cart/checkout. Successfully saved entries leave the local draft so partial failures can retry remaining entries.
- Chat retains the existing authenticated `myplug-chat` contract and backend conversation persistence. Duplicate sends are blocked, retries use the original text, and late replies/history loads cannot replace another selected conversation. Requests have a 120-second UI wait limit; this does not cancel backend work. After a timeout, history may contain a completed reply.
- `gift-finder` source and its 24 regression tests were copied from the supplied app. Its documentation records deployment to the same Supabase project as this website. This task does not independently establish live deployment state or deploy any functions. Existing `myplug-chat` and `gpt-shopping` source was not replaced or deployed.

## Verification

Run `node --test scripts/test-gift-finder.mjs scripts/test-storefront-flows.mjs` and `npm run build`.

Authenticated browser checks still needed: mobile/desktop layout, saved conversation switching, gift recommendation and no-match flows, saving gifts to cart, and checkout using the existing delivery/payment flow. No real payment or delivery booking was made.
