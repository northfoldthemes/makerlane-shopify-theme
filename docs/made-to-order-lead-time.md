# How to show a made-to-order lead time on Shopify without an app

If you make things after they are ordered, buyers want one answer before they pay: how long will it take? Shopify has no lead time field, but you can add one in about ten minutes with a metafield and a few lines of Liquid. It works in most Online Store 2.0 themes.

**Choose the shortest route:**

- Every product takes the same time: use [option 1](#option-1-the-same-text-on-every-product).
- Times differ per product: use [option 2](#option-2-a-different-time-per-product).

## Option 1: the same text on every product

1. Go to **Online Store > Themes** and choose **Customize**.
2. Open a product page from the menu at the top.
3. In the product information section choose **Add block > Text**.
4. Type your lead time, for example `Made to order. Ready to ship in 5 to 7 working days.`
5. Drag the block to just above the buy button and save.

That is all. The text shows on every product that uses this template. If you also sell items from stock, use option 2, so that they do not show a wait they do not have.

## Option 2: a different time per product

### Step 1: create the field

1. Go to **Settings > Metafields and metaobjects** and choose **Products**. Some admin screens call this page **Custom data**.
2. Choose **Add definition** and name it `Lead time`.
3. Check that the namespace and key is `custom.lead_time`. The code below depends on it.
4. Choose the type **Single line text**, one value, and save.

### Step 2: fill it in

Open a product, scroll to **Metafields** and type only the time, such as `5 to 7 working days`. Leave it empty for items you have in stock.

For many products, select them in the product list, open the bulk editor and add the lead time field as a column.

### Step 3: show it on the product page

In the theme editor open a product page, choose **Add block > Custom Liquid** in the product information section, and paste this:

```liquid
{%- assign lead_time = product.metafields.custom.lead_time.value -%}
{%- if lead_time != blank -%}
  <p class="lead-time">
    <strong>Made to order.</strong> Ready to ship in {{ lead_time | escape }}.
  </p>
{%- endif -%}
```

Products with an empty field show nothing.

**Want a default?** Give made-to-order products the tag `made-to-order` and use this version. Tagged products without their own time show the default:

```liquid
{%- if product.tags contains 'made-to-order' -%}
  {%- assign lead_time = product.metafields.custom.lead_time.value | default: '5 to 7 working days' -%}
  <p class="lead-time">
    <strong>Made to order.</strong> Ready to ship in {{ lead_time | escape }}.
  </p>
{%- endif -%}
```

### Step 4: repeat it in the cart (optional)

This step changes theme code. First duplicate the theme, then work on the copy.

Open the file that lists the cart items. It is often `sections/main-cart-items.liquid` or `sections/main-cart.liquid`. Find the loop that starts with `for item in cart.items`, and paste this below the product title:

```liquid
{%- assign lead_time = item.product.metafields.custom.lead_time.value -%}
{%- if lead_time != blank -%}
  <p class="lead-time">Ready to ship in {{ lead_time | escape }}</p>
{%- endif -%}
```

If your loop uses another name, such as `line_item`, change `item` to match. Themes with a cart drawer may need the same change in the drawer file.

## Write a lead time people trust

- **Say what the time covers.** "Ready to ship in 5 to 7 working days" is making time. Delivery comes on top, so put that in your shipping policy.
- **Use a range you can keep in a busy week.**
- **Avoid exact dates in the theme.** A date worked out by code does not know about your holidays or your queue.
- **Update it before a holiday rush.** With the bulk editor this takes a minute.

## If nothing shows

- The key must be exactly `custom.lead_time`, in small letters with an underscore.
- The product you are looking at must have a value, and it must be saved.
- The block must be on the template that this product uses. Check **Theme template** on the product page in the admin.
- No Custom Liquid block in your theme? Look for a **Custom Liquid** section instead, or use the dynamic source icon next to a text block to connect the metafield.

## Or use a theme with it built in

[Makerlane](../README.md) is a free Shopify theme for handmade shops. It has a lead time box, a personalisation field and maker profiles, and it reads the same `custom.lead_time` field. See the [live demo](https://northfold-themes.netlify.app/makerlane/product.html).

---

Written with the help of AI tools. The Liquid code was run in a local preview, not in every theme. Found a mistake? [Open an issue](https://github.com/northfoldthemes/makerlane-shopify-theme/issues).
