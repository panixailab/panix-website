// End-to-end test of the contact form in headless Chrome. Usage: node scripts/form-test.mjs <baseUrl>
import { createRequire } from 'node:module';
import path from 'node:path';
const require = createRequire(path.join('C:/Users/LRMIS 1/AppData/Local/Temp', 'pgtest', 'x.js'));
const puppeteer = require('puppeteer-core');
const base = process.argv[2];
const exe = 'D:/PANIX/marketing/remotion/node_modules/.remotion/chrome-headless-shell/win64/chrome-headless-shell-win64/chrome-headless-shell.exe';
const browser = await puppeteer.launch({ executablePath: exe });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900 });
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto(base + '/#contact', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.type('[name=name]', 'Website form test');
await page.type('[name=email]', 'admin@panixailab.com');
await page.type('[name=sites]', 'example.com/products');
await page.type('[name=data]', 'Test message from the new contact form. Product title, price and stock. Safe to delete.');
await page.select('[name=frequency]', 'Weekly');
await page.select('[name=budget]', '$100 - $500');
// wait for the Turnstile token
let token = '';
for (let i = 0; i < 30 && !token; i++) { await new Promise(r => setTimeout(r, 1000)); token = await page.$eval('[name="cf-turnstile-response"]', e => e.value).catch(() => ''); }
console.log('turnstile token:', token ? 'yes' : 'no');
await page.click('#cform button[type=submit]');
let msg = '';
for (let i = 0; i < 20; i++) { await new Promise(r => setTimeout(r, 1000)); msg = await page.$eval('.f-msg', e => e.className + ' | ' + e.textContent); if (/ ok| err/.test(msg)) break; }
console.log('result:', msg);
console.log('page errors:', errors);
await browser.close();
