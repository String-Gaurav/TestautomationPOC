# Demo web shop: your test case as a plan (full version, with registration)

data: setup/demowebshop.data.mjs

Translated from the written test case. Notes in <!-- --> explain each choice.
Registration creates a real account on the demo site, so you run this one yourself:
  npm run setup:demowebshop:full

## D01 Register, buy a gift card with a purchase order, and review the order
- open https://demowebshop.tricentis.com/
- click link "Register"
- check "Male"
- fill "First name" with "{{user.firstName}}"
- fill "Last name" with "{{user.lastName}}"
- fill "Email" with "{{unique.email}}" <!-- a fixed email (gaurav123@gmail.com) works once, then fails with "already exists" -->
- fill "Password" with "{{user.password}}" <!-- Test@123 lives in the data file, not in test code -->
- fill "Confirm password" with "{{user.password}}"
- click button "Register"
- expect "Your registration completed" is visible
- click button "Continue"
- click "Add to cart" in "$25 Virtual Gift Card"
- fill "Recipient's Name" with "{{recipient.name}}" if empty
- fill "Recipient's Email" with "{{recipient.email}}" if empty
- click button "Add to cart" in "$25 Virtual Gift Card" <!-- the page has 4 "Add to cart" buttons; 3 belong to "also bought" products -->
- expect "The product has been added to your shopping cart" is visible
- click "Shopping cart (1)"
- ? select one or all items in the shopping cart <!-- the only checkbox on each cart row is "Remove" -->
- check "I agree"
- click button "Checkout"
- select "Country" option "Germany" <!-- not in the test case, but the site requires it -->
- fill "City" with "{{address.city}}"
- fill "Address 1" with "{{address.address1}}"
- fill "Address 2" with "{{address.address2}}"
- fill "Zip / postal code" with "{{address.zip}}"
- fill "Phone number" with "{{address.phone}}"
- fill "Fax number" with "{{address.fax}}"
- click button "Continue"
- check "Purchase Order" (approved) <!-- "purchase" is on the danger list; the test case asks for this step, so it is approved -->
- click button "Continue"
- fill "PO Number" with "{{order.po}}"
- click button "Continue"
- expect page contains "Purchase Order"
- expect page contains "$25 Virtual Gift Card"
- expect page contains "Berlin"
- expect page contains "Teststrasse 1"
