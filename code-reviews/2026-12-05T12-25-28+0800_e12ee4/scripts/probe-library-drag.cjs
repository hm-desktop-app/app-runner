// Review probe for the 2026-12-05 review of HEAD e12ee42.
// Reproduces the library drag-state leak (F3) and the delayed single-click
// editor opening after leaving the library (F6).
//
// Prerequisites (as documented in AGENTS.md):
//   go build -tags server -o selfcheck/test-bin/app-runner-ui-test.exe .
//   $env:NODE_PATH = (Join-Path $PWD 'frontend\node_modules')
//   node code-reviews/2026-12-05T12-25-28+0800_e12ee4/scripts/probe-library-drag.cjs
const {chromium} = require('playwright');
const fs = require('node:fs/promises');
const path = require('node:path');
const {spawn} = require('node:child_process');
const root = path.resolve(__dirname, '../../..');
const output = path.join(root, 'selfcheck');
const port = Number(process.env.PROBE_PORT || 9393);

async function fixture(library, name, title, category) {
    const dir = path.join(library, name);
    await fs.mkdir(path.join(dir, 'content'), {recursive: true});
    await fs.writeFile(path.join(dir, 'content', 'app.exe'), 'probe entry');
    const lines = ['title = "' + title + '"', 'type = "GUI"', 'entry = "app.exe"'];
    if (category) lines.push('category = "' + category + '"');
    await fs.writeFile(path.join(dir, 'app.toml'), lines.join('\n') + '\n');
    return dir;
}
const read = (file) => fs.readFile(file, 'utf8');

async function main() {
    await fs.mkdir(output, {recursive: true});
    const library = await fs.mkdtemp(path.join(output, 'probe-lib-'));
    await fixture(library, 'alpha', 'Alpha Editor', '工具');
    await fixture(library, 'beta', 'Beta Terminal', '其他');
    const binary = path.join(output, 'test-bin', 'app-runner-ui-test.exe');
    const cache = path.join(library, '.test-cache');
    const server = spawn(binary, ['--app-dir', library], {
        cwd: root,
        windowsHide: true,
        env: {...process.env, LOCALAPPDATA: cache, XDG_CACHE_HOME: cache, WAILS_SERVER_HOST: '127.0.0.1', WAILS_SERVER_PORT: String(port)}
    });
    let browser;
    try {
        for (let i = 0; i < 120; i++) {
            try {
                const response = await fetch('http://127.0.0.1:' + port);
                if (response.ok) break;
            } catch {}
            await new Promise((resolve) => setTimeout(resolve, 100));
        }
        browser = await chromium.launch({headless: true, channel: 'msedge'});
        const page = await browser.newPage({viewport: {width: 920, height: 640}});
        await page.goto('http://127.0.0.1:' + port);
        await page.locator('#cmd-results .result').first().waitFor();
        await page.locator('#cmd-search').fill('打开应用库');
        await page.locator('.result').filter({hasText: '打开应用库'}).first().click();
        await page.locator('#lib-view.is-active').waitFor();
        await page.locator('#lib-table tr[data-id]').first().waitFor();

        const dropExternal = (selector) =>
            page.evaluate((s) => {
                const target = document.querySelector(s);
                const data = new DataTransfer();
                data.setData('text/plain', 'C:\\external\\file.txt');
                for (const type of ['dragenter', 'dragover']) target.dispatchEvent(new DragEvent(type, {bubbles: true, cancelable: true, dataTransfer: data}));
                target.dispatchEvent(new DragEvent('drop', {bubbles: true, cancelable: true, dataTransfer: data}));
            }, selector);

        /* F3 control: an external drop without a preceding row click is ignored. */
        const before = await read(path.join(library, 'alpha', 'app.toml'));
        await dropExternal('[data-filter="category:工具"]');
        await page.waitForTimeout(600);
        console.log('F3 control: alpha category unchanged =', before === (await read(path.join(library, 'alpha', 'app.toml'))));

        /* F3: a plain click leaves drag.appID behind; the next external drop moves that app. */
        await page.locator('#lib-table tr[data-id]').filter({hasText: 'Beta Terminal'}).locator('.cell-app').click();
        await page.locator('#sheet-layer.open').waitFor();
        await page.keyboard.press('Escape');
        await page.locator('#sheet-layer.open').waitFor({state: 'hidden'});
        await dropExternal('[data-filter="category:工具"]');
        await page.waitForTimeout(800);
        console.log('F3 after click+external drop: beta moved into 工具 =', /category = '工具'/.test(await read(path.join(library, 'beta', 'app.toml'))));

        /* F6: leaving the library inside the 220 ms single-click delay opens the editor afterwards. */
        await page.locator('#lib-table tr[data-id]').filter({hasText: 'Alpha Editor'}).locator('.cell-app').click();
        await page.keyboard.press('Escape');
        await page.locator('#cmd-view.is-active').waitFor();
        await page.waitForTimeout(400);
        const sheetOpen = await page.locator('#sheet-layer.open').count();
        const subtitle = sheetOpen ? await page.locator('#sheet-sub').textContent() : '';
        console.log('F6 edit dock opened after leaving the library =', sheetOpen === 1, 'subtitle =', JSON.stringify(subtitle));
    } finally {
        await browser?.close();
        server.kill();
    }
}
main().catch((error) => {
    console.error(error);
    process.exit(1);
});