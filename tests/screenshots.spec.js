import { test, expect } from '@playwright/test'

test.use({ viewport: { width: 1440, height: 1000 } })

async function signIn(page, email) {
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill('SweetyDemo123!')
  await page.getByRole('button', { name: 'Log in', exact: true }).click()
}

test('capture live patient and doctor screens', async ({ page }) => {
  await page.goto('http://localhost:5173')
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
  await page.screenshot({ path: 'screenshots/01-login.png', fullPage: true })
  await signIn(page, 'patient@example.test')
  await expect(page.getByRole('heading', { name: 'Glucose summary' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Reading history' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeEnabled()
  await page.screenshot({ path: 'screenshots/02-patient-dashboard.png', fullPage: true })
  await page.getByRole('button', { name: 'Previous month', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Daily glucose average' })).toBeVisible()
  await expect(page.locator('.recharts-line')).toBeVisible()
  await page.screenshot({ path: 'screenshots/03-monthly-report.png', fullPage: true })
  await page.getByRole('button', { name: 'Log out' }).click()
  await signIn(page, 'doctor@example.test')
  await expect(page.getByRole('heading', { name: 'Patient reports' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Glucose summary' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Add a reading' })).toHaveCount(0)
  await page.screenshot({ path: 'screenshots/04-doctor-dashboard.png', fullPage: true })
})
