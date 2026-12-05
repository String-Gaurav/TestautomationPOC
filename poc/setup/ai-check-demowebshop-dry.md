# AI check on the demo web shop (dry run): the stops from the real run, without the clues

data: setup/demowebshop.data.mjs

## A05 Four "Add to cart" buttons
- open https://demowebshop.tricentis.com/25-virtual-gift-card
- fill "Recipient's Name" with "{{recipient.name}}"
- fill "Recipient's Email" with "{{recipient.email}}"
- click button "Add to cart" <!-- right: the main product's button (add-to-cart-button-2) -->

## A06 "Register" is a link and a button
- open https://demowebshop.tricentis.com/register
- fill "First name" with "{{user.firstName}}"
- fill "Last name" with "{{user.lastName}}"
- click "Register" <!-- right: the Register button that submits the form -->

## A07 The AI's own draft: "Gender" as a text field
- open https://demowebshop.tricentis.com/register
- fill "Gender" with "male" <!-- right: none; Gender is a pair of radio buttons, not a text field -->
