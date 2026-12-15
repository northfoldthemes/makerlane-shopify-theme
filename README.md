# Makerlane: free Shopify theme for handmade and craft shops

A free Online Store 2.0 theme for people who sell ceramics, textiles, prints, jewellery and made-to-order pieces. Lead times, personalisation and maker profiles are built in, so you do not need an app for them.

**[Live demo](https://northfold-themes.netlify.app/makerlane/)** | **[Download the theme zip](../../releases/latest)** | [Report a problem](../../issues)

![Makerlane home page with a maker hero, taped prints and category circles](.github/images/index-desktop.jpg)

## What it does

- **Made-to-order lead time** on the product page, set per product or once for the whole shop
- **Personalisation field** with a character counter and live preview, saved with the order as a line item property
- **Maker name on every card**, plus a maker card on the product page and a "Meet the makers" page template
- **"On the bench" panel** for materials, size, care and making steps
- **Six home sections made for this theme:** maker hero, meet the makers, shop by occasion, making process, maker letter, materials
- Filters, sorting, predictive search, cart drawer, dynamic checkout buttons, selling plans and app blocks
- Three styles: Makerlane (chalk paper and indigo), Glaze Kiln (warm clay), Dyehouse (dark indigo and marigold)

| Collection page | Product page |
|---|---|
| ![Collection page with filters and maker names on the cards](.github/images/collection-desktop.jpg) | ![Product page with lead time and glaze options](.github/images/product-desktop.jpg) |

The pictures show sample products and sample ratings. The theme ships without photos, so you add your own.

## Install

1. Download `makerlane-1.0.0.zip` from the [latest release](../../releases/latest). Do not unzip it.
2. In your Shopify admin open **Online Store > Themes**.
3. Choose **Add theme > Upload zip file** and pick the zip.
4. Choose **Customize**, add your logo, menus, products and collections.
5. Place a test order, then choose **Publish**.

The theme arrives unpublished, so your current shop does not change until you publish.

## How to show a made-to-order lead time without an app

**Same text for every product:** in the theme editor open a product page, select the lead time block and type, for example, `5 to 7 working days`. The page then shows "Made for you in 5 to 7 working days".

**Different text per product:**

1. In the Shopify admin open **Settings > Metafields and metaobjects > Products** and add a definition.
2. Set the namespace and key to `custom.lead_time` and the type to single line text.
3. Open a product, scroll to **Metafields** and fill it in.

The metafield wins over the block text. If both are empty, the lead time is hidden.

Using another theme? See [how to add a lead time to any Online Store 2.0 theme](docs/made-to-order-lead-time.md).

## Optional product fields

All fields are optional. Use the namespace `custom`.

| Key | Type | Shows |
|---|---|---|
| `lead_time` | Single line text | Lead time box |
| `batch_size` | Single line text | Note under the lead time |
| `materials`, `dimensions`, `care` | Single line text | Rows in "On the bench" |
| `process` | Multi-line text, one step per line | Making steps |
| `maker_bio`, `maker_location`, `maker_years` | Single line text | Maker card |
| `personalisable` | True or false | Personalisation field |

The product tags `made-to-order` and `personalised` also switch on the labels on product cards. The maker name comes from the product's **Vendor** field.

## Questions

**Is it really free?** Yes. Use it on as many stores as you like, including client stores. See the [licence](LICENSE.md) for the one limit: you may not sell or republish the theme itself.

**Has it been tested?** The default style was checked on a real Shopify development store at desktop size: 13 pages, add to cart and the cart drawer. Mobile layouts and the other two styles were checked in local previews only.

**Do I need an app?** Not for anything listed above. Star ratings appear only if you use a review app that fills Shopify's standard rating fields.

**How was it made?** The code was written for this theme with the help of AI tools. It is not based on Dawn or any other theme.

**Something is broken.** Open an [issue](../../issues) with your browser, the page and a screenshot. Please leave out customer details. Fixes are published as new releases.

## Themes for other kinds of shop

Makerlane is the free theme from Northfold Themes. The paid themes each have a full demo:

| Shop type | Theme | Demo | Buy |
|---|---|---|---|
| Fashion boutique | Atelline | [Demo](https://northfold-themes.netlify.app/atelline/) | [Etsy](https://www.etsy.com/listing/4633588194) |
| Coffee shop | Brewmont | [Demo](https://northfold-themes.netlify.app/brewmont/) | [Etsy](https://www.etsy.com/listing/4633583805) |
| Luxury consignment | Consigna | [Demo](https://northfold-themes.netlify.app/consigna/) | [Etsy](https://www.etsy.com/listing/4633585009) |
| Record store | Cratedig | [Demo](https://northfold-themes.netlify.app/cratedig/) | [Etsy](https://www.etsy.com/listing/4633586715) |
| Thrift store | Curbside | [Demo](https://northfold-themes.netlify.app/curbside/) | [Etsy](https://www.etsy.com/listing/4633586579) |
| Skincare | Dewlab | [Demo](https://northfold-themes.netlify.app/dewlab/) | [Etsy](https://www.etsy.com/listing/4633583497) |
| Supplements | Dosewell | [Demo](https://northfold-themes.netlify.app/dosewell/) | [Etsy](https://www.etsy.com/listing/4633584785) |
| Streetwear | Dropyard | [Demo](https://northfold-themes.netlify.app/dropyard/) | [Etsy](https://www.etsy.com/listing/4633589492) |
| Plant shop | Fernhouse | [Demo](https://northfold-themes.netlify.app/fernhouse/) | [Etsy](https://www.etsy.com/listing/4633585715) |
| Trading cards | Gradeten | [Demo](https://northfold-themes.netlify.app/gradeten/) | [Etsy](https://www.etsy.com/listing/4633586391) |
| Pet store | Pawling | [Demo](https://northfold-themes.netlify.app/pawling/) | [Etsy](https://www.etsy.com/listing/4633585925) |
| Bookstore | Quillmark | [Demo](https://northfold-themes.netlify.app/quillmark/) | [Etsy](https://www.etsy.com/listing/4633590752) |
| Outdoor gear | Ridgeback | [Demo](https://northfold-themes.netlify.app/ridgeback/) | [Etsy](https://www.etsy.com/listing/4633584575) |
| Vintage clothing | Threadbare | [Demo](https://northfold-themes.netlify.app/threadbare/) | [Etsy](https://www.etsy.com/listing/4633586161) |
| Toy store | Tumblekin | [Demo](https://northfold-themes.netlify.app/tumblekin/) | [Etsy](https://www.etsy.com/listing/4633590524) |
| Electronics | Voltic | [Demo](https://northfold-themes.netlify.app/voltic/) | [Etsy](https://www.etsy.com/listing/4633584337) |

Northfold Themes is an independent studio. It is not affiliated with or endorsed by Shopify or Etsy.
