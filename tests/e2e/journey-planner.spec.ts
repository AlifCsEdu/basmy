import { test, expect } from '@playwright/test'

const defaultCityFallbackMatcher = /kuala terengganu/i

test.describe('Journey planner experience', () => {
  test('user can plan a journey and map controls adapt to device', async ({ page }, testInfo) => {
    page.on('console', (message) => {
      // Helps debug hydration issues when running under Playwright CI
      console.log(`console:${message.type()}: ${message.text()}`)
    })

    await page.goto('/planner')

    const citiesResponse = page.waitForResponse((response) =>
      response.url().includes('/api/cities') && response.request().method() === 'GET'
    )

    const citySelect = page.locator('#city-select')
    await expect(citySelect).toBeVisible()
    await expect(citySelect).toBeEnabled()

    await citiesResponse

    await expect
      .poll(async () => {
        return await citySelect.evaluate((node) => {
          const select = node as HTMLSelectElement | null
          return select?.options.length ?? 0
        })
      })
      .toBeGreaterThan(1)

    const firstCityValue = await citySelect.evaluate((node) => {
      const select = node as HTMLSelectElement | null
      if (!select) return null
      const options = Array.from(select.options).filter((option) => option.value)
      if (!options.length) return null
      const candidate = options[0]
      return { value: candidate.value, label: candidate.textContent ?? '' }
    })

    expect(firstCityValue).not.toBeNull()

    if (firstCityValue) {
      await citySelect.selectOption(firstCityValue.value)
      await expect(citySelect).toHaveValue(firstCityValue.value)
    }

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

    const resultsHeading = page.getByRole('heading', { name: /Cadangan Laluan|Suggested Routes/i })
    await expect(resultsHeading).toBeVisible()

    const directSection = page.locator('[data-testid="planner-direct-results"]')
    await expect(directSection).toBeVisible()
    await expect(directSection.locator('li').first()).toBeVisible()

    const plannerColumn = page.locator('form').first()
    const mapPanel = page.locator('aside').first()
    const [plannerBox, mapBox] = await Promise.all([plannerColumn.boundingBox(), mapPanel.boundingBox()])

    expect(plannerBox?.width ?? 0).toBeGreaterThan(200)
    expect(mapBox?.width ?? 0).toBeGreaterThan(200)

    const isMobile = /mobile/i.test(testInfo.project.name)
    if (isMobile) {
      expect((mapBox?.y ?? 0)).toBeGreaterThan((plannerBox?.y ?? 0))
      expect(Math.abs((plannerBox?.x ?? 0) - (mapBox?.x ?? 0))).toBeLessThanOrEqual(40)
    } else {
      expect((plannerBox?.x ?? 0)).toBeLessThan(mapBox?.x ?? 0)
    }

    const fitButton = page.getByRole('button', { name: 'FIT' })
    await expect(fitButton).toBeVisible({ timeout: 15000 })

    const hasMousePointer = !/mobile/i.test(testInfo.project.name)
    const zoomInControl = page.locator('.leaflet-control-zoom-in')
    if (hasMousePointer) {
      await expect(zoomInControl).toBeVisible({ timeout: 15000 })
    } else {
      await expect(zoomInControl).toBeVisible({ timeout: 15000 })
    }

    await expect(page.locator('text=/Tiada laluan ditemui|No routes found/')).toHaveCount(0)
  })
})
