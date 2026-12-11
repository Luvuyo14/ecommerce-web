# E-Commerce Shop (frontend)

A small online shop built with **plain HTML, CSS and JavaScript**, with no framework and no build step. It uses my [E-Commerce API](https://github.com/Luvuyo14/ecommerce-api) for everything: products, accounts, the cart, orders and Paystack payments.

**Live demo:** <https://luvuyo14.github.io/ecommerce-web/>

> The demo's API runs on a free plan, so the first request after a quiet period can take about a minute while the server wakes up. Payments use Paystack **test mode**, so no real money moves. Test card: `4084 0840 8408 4081`, CVV `408`, any future expiry.

| | |
|---|---|
| ![The shop with search and products](docs/screenshots/shop.png) | ![The cart with a total](docs/screenshots/cart.png) |
| ![An order marked as paid](docs/screenshots/order-paid.png) | ![The admin overview](docs/screenshots/admin.png) |

## What it does

- Browse and search products, with pages and a page for each product
- Sign up, log in and log out, with a message under every field that has a problem
- A cart that lives on the server: add, change quantities, remove, clear
- Checkout, a review page for the order, and payment on Paystack's secure page
- A return page that confirms the payment with the API before saying it worked, and a **Check my payment** button for anyone who paid but never came back
- Order history
- An admin page (overview, products, all orders) for admins only

## How a payment works

```
Cart -> Checkout -> Order page (pending) -> Pay now -> Paystack -> Return page -> Order page (paid)
```

The page never trusts the address Paystack sends the visitor back to. It asks the API to verify the payment, the API asks Paystack, and only then does the order become paid. The API also receives a signed webhook from Paystack, so an order is marked paid even if the visitor closes the tab.

## Decisions I would like to point out

- **No framework.** Every file is small and plain, so it is easy to see how a browser calls an API.
- **Everything from the API is shown with `textContent`, never `innerHTML`**, so a product called `<script>...` shows as text and can never run.
- **A Content Security Policy** on every page only allows the page's own scripts and connections to the two API addresses.
- **`?next=` redirects only go to the shop's own pages**, never to another website.
- **The payment link is only followed if it is HTTPS on `paystack.com`.**
- **The browser never does the money maths.** It shows the totals that the API calculated, and prices are stored as whole cents.
- **The API is the real lock.** The admin link is hidden from customers, but that is only a convenience: every admin request is checked by the API, which answers 403 to anyone who is not an admin.
- **A wrong login marks both fields** and does not say which one was wrong, so nobody can find out which emails have accounts.
- **Accessibility:** a skip link, labelled fields, messages announced to screen readers, visible keyboard focus and support for reduced motion.

### The token trade-off

After logging in, the JWT is kept in `localStorage`, so the visitor stays logged in between visits. Any script running on the page could read it, so an XSS bug could steal it. This project reduces that risk with `textContent`, the Content Security Policy and short-lived tokens. A production app could keep the token in an `HttpOnly` cookie that scripts cannot read, at the cost of adding CSRF protection to the API.

## Run it on your own computer

You need Node.js and the [API](https://github.com/Luvuyo14/ecommerce-api) running locally.

1. In the API's `.env`, allow this page and set where Paystack sends visitors afterwards:

   ```
   CORS_ORIGINS=http://localhost:5501
   PAYSTACK_CALLBACK_URL=http://localhost:5501/payment-return.html
   ```

2. Start this page:

   ```
   npm start
   ```

3. Open <http://localhost:5501>.

On `localhost` the page talks to the API at `http://localhost:3000`. Anywhere else it uses the live API. Both addresses are in `js/config.js`.

## Project structure

```
index.html, product.html, cart.html, order.html, orders.html,
payment-return.html, login.html, signup.html, admin.html
css/styles.css      the whole theme, with the colours as variables at the top
js/                 one small module per job (api, session, cart, orders, forms, pages...)
docs/screenshots/   the pictures above
```

## What I would do next

- Automated browser tests for the main journeys (for example with Playwright). For now the checks are manual.
- Move the token into an `HttpOnly` cookie.
- Refunds and an order detail page in the admin area.
- Rebuild the interface with a framework as a comparison.

## Known limits

- The API's free plan sleeps, so the first request can be slow.
- The page has no automated tests yet.
- Payments run in Paystack test mode only.
