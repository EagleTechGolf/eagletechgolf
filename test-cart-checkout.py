#!/usr/bin/env python3
"""Test cart checkout flow with Playwright"""
import asyncio
import json
from playwright.async_api import async_playwright

async def test_cart_checkout():
    async with async_playwright() as p:
        browser = await p.chromium.connect_over_cdp(
            "wss://connect.anchorbrowser.io/?sessionId=1cbb4a78-e4d6-4473-a12f-b0b24ff8f5cf"
        )
        page = await browser.new_page()

        # 1. Go to catalog, add item to cart
        print("1. Loading catalog...")
        await page.goto("https://eagletechos.polsia.app/catalog", wait_until="networkidle")

        # Check page title
        print(f"   Title: {await page.title()}")

        # Find first Add to Cart button
        try:
            add_btn = page.locator('button:has-text("Add to Cart")').first
            await add_btn.click()
            print("   ✓ Added item to cart")
        except Exception as e:
            print(f"   ✗ Could not find Add to Cart button: {e}")
            await browser.close()
            return

        # Wait for cart drawer
        await page.wait_for_timeout(500)

        # 2. Go to cart page
        print("\n2. Loading cart page...")
        await page.goto("https://eagletechos.polsia.app/cart", wait_until="networkidle")
        print(f"   Title: {await page.title()}")

        # Check for console errors
        page.on("console", lambda msg: print(f"   [CONSOLE {msg.type}] {msg.text[:200]}"))

        # Check localStorage for cart
        cart = await page.evaluate("localStorage.getItem('cart')")
        print(f"   Cart items: {cart}")

        # Fill in checkout form
        try:
            email_input = page.locator('#checkout-email')
            name_input = page.locator('#checkout-name')

            if await email_input.count() > 0:
                await email_input.fill("test@example.com")
                await name_input.fill("Test User")
                print("   ✓ Filled checkout form")

                # Click checkout button
                checkout_btn = page.locator('.btn-checkout')
                if await checkout_btn.count() > 0:
                    print("\n3. Clicking checkout...")
                    # Intercept network requests to see what's happening
                    async def handle_response(response):
                        url = response.url
                        if '/api/orders' in url or '/api/discount' in url:
                            try:
                                body = await response.text()
                                print(f"   API Response {response.status} {url}: {body[:200]}")
                            except:
                                pass

                    page.on("response", handle_response)

                    await checkout_btn.click()
                    await page.wait_for_timeout(3000)
                    print("   ✓ Checkout button clicked")

                    # Check for any errors/alerts
                    try:
                        # Check if order was created
                        local_storage = await page.evaluate("localStorage.getItem('pending_purchase')")
                        print(f"   Pending purchase: {local_storage}")
                    except:
                        pass

            else:
                print("   ✗ Checkout form fields not found")
                # Check what's on the page
                content = await page.inner_html('body')
                print(f"   Page content (first 500 chars): {content[:500]}")

        except Exception as e:
            print(f"   Error: {e}")

        # Take a screenshot
        await page.screenshot(path="/tmp/cart-checkout-test.png")
        print("\n   Screenshot saved to /tmp/cart-checkout-test.png")

        await browser.close()

asyncio.run(test_cart_checkout())