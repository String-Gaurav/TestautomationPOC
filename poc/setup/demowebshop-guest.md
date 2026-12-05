# Demo web shop: the same journey as a guest (no account, no password)

data: setup/demowebshop.data.mjs

This is the version Claude ran. It follows the written test case, except:
- no registration (a guest checks out instead), so "Your Name" and "Your Email" on the gift card are empty and get filled
- it stops on the "Confirm order" page and never clicks Confirm
- Country was left out at first, exactly as in the written test case; Setup stopped with the site's own message "Country is required.", so it was added

## D02 Guest: buy a gift card with a purchase order, and review the order
- open https://demowebshop.tricentis.com/
- click "Add to cart" in "$25 Virtual Gift Card"
- fill "Recipient's Name" with "{{recipient.name}}" if empty
- fill "Recipient's Email" with "{{recipient.email}}" if empty
- fill "Your Name" with "{{guest.firstName}}" if empty
- fill "Your Email" with "{{guest.email}}" if empty
- click button "Add to cart" in "$25 Virtual Gift Card" <!-- the page has 4 "Add to cart" buttons; 3 belong to "also bought" products -->
- expect "The product has been added to your shopping cart" is visible
- click "Shopping cart"
- ? select one or all items in the shopping cart <!-- the only checkbox on each cart row is "Remove" -->
- check "I agree"
- click button "Checkout"
- click button "Checkout as Guest"
- fill "First name" with "{{guest.firstName}}"
- fill "Last name" with "{{guest.lastName}}"
- fill "Email" with "{{guest.email}}"
- select "Country" option "Germany" <!-- added after Setup reported the site's message "Country is required." -->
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
