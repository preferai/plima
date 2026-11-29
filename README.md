# Plima: local prototype

A clickable prototype of "Plima", a booking platform for boat rentals, excursions, water toys, equipment and extras around Dubrovnik. It runs only in the browser. Nothing is sent, charged or published.

## Open it

Double-click `index.html`. No server, install or internet connection is needed.

## What you can try

1. **Guest:** choose a delivery point and dates on the home page, open an offer, send a request, and read the confirmation with the message previews.
2. **Provider:** open `Provider view` (top right). Confirm or decline the request, then look at the guest message. In the `Catalog status` tab you can hide the sample items from guests.
3. **Track:** under `My request`, look up a reference to see the status and the answer.
4. **Languages:** English, Croatian and German (switcher in the header). Croatian and German are drafts and need a proofread.

## What is real and what is mocked

| Real in the prototype | Mocked |
|---|---|
| Catalog, filters, price calculation, validation, request flow, statuses | Emails and WhatsApp messages (shown as previews only) |
| Requests kept in this browser (`localStorage`), also visible in a second tab | Payment (the online option is a labelled demo, nothing is charged) |
| | Availability, accounts, login, database, hosting |

## Catalog data

- Items with a provider (`Zaton Boats`, `Elaphite Tours`) are modelled on real offers: capacities, engine sizes and "from" prices, under neutral names. The rental price unit ("per day") is an assumption.
- Items without a provider are **sample listings** and show a "Sample, provider needed" badge. Blue Cave and sunset cruise prices and times are placeholders.
- Edit offers, prices and delivery points in `data.js`. UI texts are in `i18n.js`.

## Reset

`Provider view` → `Reset demo data`, or clear this site's data in the browser.

## Files

```
index.html   page shell
style.css    styles (system fonts only)
app.js       router, views, request flow
data.js      offers, categories, delivery points
i18n.js      UI texts in en / hr / de
assets/      logo, favicon, wave, illustrations (SVG)
```
