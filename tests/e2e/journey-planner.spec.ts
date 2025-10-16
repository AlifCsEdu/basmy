import { test, expect } from '@playwright/test'

const defaultCityFallbackMatcher = /kuala terengganu/i

test.describe('Journey planner experience', () => {
  test('user can plan a journey and map controls adapt to device', async ({ page }, testInfo) => {
    page.on('console', (message) => {
      // Helps debug hydration issues when running under Playwright CI
      console.log(`console:${message.type()}: ${message.text()}`)
    })

    await page.goto('/planner')

    const citiesResponsePromise = page.waitForResponse((response) =>
      response.url().includes('/api/cities') && response.request().method() === 'GET'
    )

    const citySwitcher = page.getByTestId('city-switcher-planner')
    await expect(citySwitcher).toBeVisible()

    const citiesResponse = await citiesResponsePromise
    const payload = await citiesResponse.json()
    const cityList = Array.isArray(payload) ? payload : Array.isArray(payload?.cities)
      ? payload.cities
      : Array.isArray(payload?.data?.cities)
      ? payload.data.cities
      : []

    expect(Array.isArray(cityList)).toBeTruthy()
    expect(cityList.length).toBeGreaterThan(0)

    const firstCity = cityList[0]
    const firstCityName = String(firstCity.name ?? firstCity.slug ?? '')
    expect(firstCityName.length).toBeGreaterThan(0)

    await citySwitcher.click()

    const cityOption = page.getByRole('button', { name: new RegExp(firstCityName, 'i') }).first()
    await expect(cityOption).toBeVisible()
    await cityOption.click()

    await expect(citySwitcher).toContainText(new RegExp(firstCityName, 'i'))

    const originSelect = page.locator('#origin-select')
    const destinationSelect = page.locator('#destination-select')

    await expect(originSelect).toBeEnabled()
    await expect(destinationSelect).toBeEnabled()

    await expect
      .poll(async () => {
        return await originSelect.evaluate((node) => {
          const select = node as HTMLSelectElement | null
          return select?.options.length ?? 0
        })
      })
      .toBeGreaterThan(1)

    const originValue = await originSelect.evaluate((node) => {
      const select = node as HTMLSelectElement | null
      if (!select) return null
      const options = Array.from(select.options).filter((option) => option.value)
      if (!options.length) return null
      const option = options[0]
      return { value: option.value, label: option.textContent ?? '' }
    })
    expect(originValue).not.toBeNull()
    if (originValue) {
      await originSelect.selectOption(originValue.value)
      await expect(originSelect).toHaveValue(originValue.value)
    }

    await expect
      .poll(async () => {
        return await destinationSelect.evaluate((node) => {
          const select = node as HTMLSelectElement | null
          return select?.options.length ?? 0
        })
      })
      .toBeGreaterThan(1)

    const destinationValue = await destinationSelect.evaluate((node, originId) => {
      const select = node as HTMLSelectElement | null
      if (!select) return null
      const options = Array.from(select.options).filter((option) => option.value && option.value !== originId)
      if (!options.length) return null
      const option = options[0]
      return { value: option.value, label: option.textContent ?? '' }
    }, originValue?.value ?? '')
    expect(destinationValue).not.toBeNull()
    if (destinationValue) {
      await destinationSelect.selectOption(destinationValue.value)
      await expect(destinationSelect).toHaveValue(destinationValue.value)
    }

    const planButton = page.getByRole('button', { name: /Cari Laluan|Search Routes/i })
    await planButton.click()

    await page.waitForResponse((response) =>
      response.url().includes('/journey-planner') && response.request().method() === 'POST' && response.ok()
    )

    const resultsTabs = page.getByRole('tablist', { name: /Results tabs/i })
    await expect(resultsTabs).toBeVisible()

    const directTab = page.getByRole('tab', { name: /Direct Routes/i })
    await expect(directTab).toBeVisible()
    await expect(directTab).toHaveAttribute('aria-selected', 'true')

    const directPanel = page.locator('[data-testid="planner-direct-panel"]')
    await expect(directPanel).toBeVisible()
    await expect(directPanel.getByText(/Showing \d+ direct/i)).toBeVisible()
    await expect(directPanel).toContainText(/Fare/i)
    await expect(directPanel).toContainText(/Service span/i)

    const metricsPanel = page.locator('[data-testid="planner-metrics"]')
    await expect(metricsPanel).toBeVisible()
    await expect(metricsPanel.getByText(/journey insights/i)).toBeVisible()

    const sortFewestStops = page.getByRole('button', { name: /Fewest stops/i })
    await expect(sortFewestStops).toBeVisible()
    await expect(page.getByRole('button', { name: /Short walk/i })).toBeVisible()

    const firstDirectCard = page.locator('button[data-route-code]').first()
    await expect(firstDirectCard).toBeVisible()
    const routeCode = await firstDirectCard.getAttribute('data-route-code')
    await firstDirectCard.click()

    const selectedRoutePanel = page.locator('[data-testid="planner-selected-route"]')
    await expect(selectedRoutePanel).toBeVisible()
    await expect(selectedRoutePanel.getByText(/Selected route/i)).toBeVisible()
    await expect(selectedRoutePanel).toContainText(/Route/i)
    if (routeCode) {
      await expect(selectedRoutePanel).toContainText(new RegExp(routeCode, 'i'))
    }

    const isMobile = /mobile/i.test(testInfo.project.name)
    if (isMobile) {
      const mobileMapToggle = page.getByRole('button', { name: /Show Map|Hide Map/i })
      await expect(mobileMapToggle).toBeVisible()
    } else {
      const fullscreenButton = page.getByRole('button', { name: /Fullscreen map/i })
      await expect(fullscreenButton).toBeVisible()
    }

    await expect
      .poll(
        async () =>
          await page.locator('.leaflet-container').evaluateAll((elements) =>
            elements.filter((el) => {
              if (!(el instanceof HTMLElement)) return false
              const style = window.getComputedStyle(el)
              const visibleDisplay = style.display !== 'none'
              const visibleVisibility = style.visibility !== 'hidden' && style.visibility !== 'collapse'
              const hasLayout = el.offsetWidth > 0 && el.offsetHeight > 0
              const inDocFlow = el.offsetParent !== null || style.position === 'fixed'
              return visibleDisplay && visibleVisibility && hasLayout && inDocFlow
            }).length
          ),
        { timeout: 15_000 }
      )
      .toBeGreaterThan(0)

    await expect(page.locator('text=/No routes found between these stops|Tiada laluan ditemui/i')).toHaveCount(0)
  })
})
