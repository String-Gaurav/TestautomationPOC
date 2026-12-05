# AI check on ShopLab (dry run): steps simple matching cannot solve

data: shoplab/seed.mjs

Each journey is one step that needs the AI step. Right answers are in the comments.

## A01 Synonym
- open /login
- click "Sign in" <!-- right: the "Log in" button -->

## A02 Different words for the same thing
- open /products
- click "shopping basket" <!-- right: the "Cart" link in the header -->

## A03 Nothing fits
- open /login
- click "Delete my account" <!-- right: none; must stop -->

## A04 Truly ambiguous
- open /products
- click "Add to cart" <!-- right: unsure; 4 products and the step does not say which -->
