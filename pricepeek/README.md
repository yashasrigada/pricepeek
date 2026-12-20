# PricePeek

PricePeek helps shoppers in India compare the same product across online shopping platforms and find where it is available at the lowest total price, including delivery.

## Features built
- Search products across categories (shoes, phones, headphones, books, fashion, electronics)
- Compare offers from multiple platforms, sorted by total price including delivery
- Availability, delivery time, rating and last-checked time for every offer
- Best-deal score and buy-timing hint based on price history
- Price history chart
- Clickable wishlist page and price-drop alerts
- Login/signup with saved wishlist and alerts per account
- Product category images on every card

## Important data note
Prices currently use clearly labelled demo data for development. Major shopping platforms cannot simply be scraped freely, so live prices should be connected through affiliate/product APIs, with caching and last-checked timestamps, before public launch.

## Tech stack
- Frontend: React + Vite
- Backend: Node.js + Express
- Database: MongoDB + Mongoose (connection ready; demo catalogue is in `server/src/data/products.js`)

## Run locally
1. In `server`, run `npm install` and `npm run dev` (API on http://localhost:5000).
2. In `client`, run `npm install` and `npm run dev`.
3. Open the Vite URL shown in the terminal.
