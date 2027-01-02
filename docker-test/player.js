import readline from 'node:readline';
import * as browsers from 'playwright-core';
import { SERVER_PORT } from '../src/shared/constants.js';
import { TEXT } from '../src/shared/texts.js';
import '../server.js';

const JOINING_MS = 60_000;
// Longer than a guest waits before taking a silent host for lost.
const STAY_MS = 12_000;

const [role, browserName, code] = process.argv.slice(2);
const browser = await browsers[browserName].launch();
const page = await browser.newPage();
page.setDefaultTimeout(JOINING_MS);
page.on('console', (message) => {
  if (message.type() === 'error') console.error(`${role}: ${message.text()}`);
});
page.on('pageerror', (error) => {
  console.error(`${role}:`, error);
  process.exit(1);
});

const press = (name) => page.getByRole('button', { name, exact: true }).click();
const open = async (hash = '') => {
  await page.goto(`http://127.0.0.1:${SERVER_PORT}/${hash}`);
  await press(TEXT.creator.begin);
};
const meetFriend = () => page.locator('.friends .friend').waitFor();

const roles = {
  async host() {
    await open();
    await press(TEXT.title.host);
    await page.locator('.invitation button:enabled').waitFor({ state: 'attached' });
    console.log(`code ${await page.locator('.invitation .code').textContent()}`);
    await meetFriend();
    console.log('met');
    await new Promise((resolve) => { readline.createInterface({ input: process.stdin }).once('line', resolve); });
    await press(TEXT.menu.menu);
    await press(TEXT.menu.leave);
    await page.getByText(TEXT.title.host, { exact: true }).waitFor();
  },
  async guest() {
    await open(`#join=${code}`);
    const refusal = page.locator('.joining .notice').filter({ hasText: new RegExp(Object.values(TEXT.failures).join('|')) });
    await Promise.race([
      meetFriend(),
      refusal.waitFor().then(async () => { throw new Error(await refusal.textContent()); }),
    ]);
    await page.waitForTimeout(STAY_MS);
    if (await page.getByText(TEXT.company.waiting).isVisible()) throw new Error(TEXT.company.waiting);
    console.log('stayed');
    await page.getByText(TEXT.failures.closed).waitFor();
  },
};

try {
  await roles[role]();
  process.exit(0);
} catch (error) {
  console.error(`${role}:`, error);
  process.exit(1);
}
