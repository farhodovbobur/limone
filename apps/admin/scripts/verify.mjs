#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { API, APP, seedSession, settleMotion, signIn } from './lib/session.mjs';

const results = [];
const check = (name, pass, detail = '') => {
  results.push({ name, pass, detail });
  const mark = pass ? '[32m✓[0m' : '[31m✗[0m';
  console.log(`  ${mark} ${name}${detail && !pass ? `  — ${detail}` : ''}`);
};

const shell = (page) =>
  page.evaluate(() => {
    const panel = document.getElementById('app-sidebar');
    const toggle = document.getElementById('app-nav-toggle');
    const content = toggle?.closest('div.shell-motion') ?? null;
    const scrim = document.querySelector('button.z-25');
    const dd = document.querySelector('.ant-dropdown');
    const cls = dd ? [...dd.classList] : null;
    const size = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height) };
    };
    return {
      path: location.pathname,
      width: window.innerWidth,
      coarsePointer: window.matchMedia('(pointer: coarse)').matches,
      drawerOpen: panel ? !panel.classList.contains('-translate-x-full') : null,
      contentInert: content ? content.hasAttribute('inert') : null,
      focusInPanel: panel ? panel.contains(document.activeElement) : null,
      focusOnToggle: document.activeElement === toggle,
      scrimHidden: scrim ? getComputedStyle(scrim).display === 'none' : null,
      dropdown: !dd
        ? 'absent'
        : cls.includes('ant-dropdown-hidden')
          ? 'closed'
          : cls.some((c) => /-leave/.test(c))
            ? 'leaving'
            : 'open',
      layout: document.querySelector('.ant-table') ? 'table' : 'stacked',
      contentPaddingLeft: content
        ? getComputedStyle(content).paddingLeft
        : null,
      targets: {
        navToggle: size(toggle),
        bell: size(document.querySelector('header [aria-label]:last-of-type')),
        back: size(document.querySelector('[aria-label]')),
      },
    };
  });

const settle = (page, ms = 350) => page.waitForTimeout(ms);

async function openDrawer(page) {
  if (!(await shell(page)).drawerOpen) {
    await page.locator('#app-nav-toggle').click();
    await settle(page);
  }
}

async function drawerFlows(page) {
  console.log('\ndrawer — navigatsiya');

  const flows = [
    ['nav → boshqa sahifa', '/users', '[data-nav="dashboard"]'],
    ['nav → turgan sahifa', '/users', '[data-nav="users"]'],
  ];
  for (const [label, start, selector] of flows) {
    await page.goto(`${APP}${start}`, { waitUntil: 'networkidle' });
    await openDrawer(page);
    const before = (await shell(page)).path;
    await page.locator(selector).click();
    await settle(page);
    const after = await shell(page);
    check(
      `${label} (marshrut ${before === after.path ? "o'zgarmadi" : "o'zgardi"})`,
      after.drawerOpen === false,
      `drawerOpen=${after.drawerOpen}`,
    );
  }

  const menuFlows = [
    ['menyu → boshqa sahifa', '/users'],
    ['menyu → turgan sahifa', '/profile'],
  ];
  for (const [label, start] of menuFlows) {
    await page.goto(`${APP}${start}`, { waitUntil: 'networkidle' });
    await openDrawer(page);
    await page.locator('[data-menu-trigger]').click();
    await settle(page);
    const before = (await shell(page)).path;
    await page.locator('[data-menu="profile"]').click();
    await settle(page);
    const after = await shell(page);
    check(
      `${label} (marshrut ${before === after.path ? "o'zgarmadi" : "o'zgardi"})`,
      after.drawerOpen === false,
      `drawerOpen=${after.drawerOpen}`,
    );
  }
}

async function drawerExits(page) {
  console.log('\ndrawer — yopish usullari');

  await page.goto(`${APP}/users`, { waitUntil: 'networkidle' });
  await openDrawer(page);
  const opened = await shell(page);
  check('toggle ochadi', opened.drawerOpen === true);
  check("kontent inert bo'ladi", opened.contentInert === true);
  check('fokus panelga kiradi', opened.focusInPanel === true);

  const { width, height } = page.viewportSize();
  await page
    .locator('button.z-25')
    .click({ position: { x: width - 24, y: Math.round(height / 2) } });
  await settle(page);
  check('scrim yopadi', (await shell(page)).drawerOpen === false);

  await openDrawer(page);
  await page.keyboard.press('Escape');
  await settle(page);
  const closed = await shell(page);
  check('Escape yopadi', closed.drawerOpen === false);
  check("fokus toggle'ga qaytadi", closed.focusOnToggle === true);
  check('kontent inert emas', closed.contentInert === false);
}

async function dropdownMotion(page) {
  console.log('\ndropdown — chiqish animatsiyasi');

  await page.goto(`${APP}/profile`, { waitUntil: 'networkidle' });
  await openDrawer(page);
  await page.locator('[data-menu-trigger]').click();
  await settle(page);
  await page.locator('[data-menu="profile"]').click();
  const acted = await shell(page);
  check(
    'amal bilan yopilish — animatsiyasiz',
    acted.dropdown === 'closed' || acted.dropdown === 'absent',
    `dropdown=${acted.dropdown} (kutilgan: closed)`,
  );

  await openDrawer(page);
  await page.locator('[data-menu-trigger]').click();
  await settle(page);
  await page.keyboard.press('Escape');
  const escaped = await shell(page);
  check(
    'Escape bilan yopilish — fade qoladi',
    escaped.dropdown === 'leaving',
    `dropdown=${escaped.dropdown} (kutilgan: leaving)`,
  );

  await settle(page);
  await openDrawer(page);
  await page.locator('[data-menu-trigger]').click();
  await settle(page);
  await page.keyboard.press('Escape');
  await settle(page);
  const first = await shell(page);
  check(
    '1-Escape faqat dropdown yopadi',
    first.drawerOpen === true && first.dropdown !== 'open',
    `drawer=${first.drawerOpen} dropdown=${first.dropdown}`,
  );
  await page.keyboard.press('Escape');
  await settle(page);
  check('2-Escape drawer yopadi', (await shell(page)).drawerOpen === false);
}

const CHROME_TARGETS = [
  ['nav toggle', '#app-nav-toggle'],
  ['bildirishnoma', '#app-notif-toggle'],
];

async function touchTargets(page) {
  console.log('\nsensorli nishonlar');

  await page.goto(`${APP}/users`, { waitUntil: 'networkidle' });
  const state = await shell(page);
  check('coarse pointer emulyatsiyasi yoqilgan', state.coarsePointer === true);

  for (const [name, selector] of CHROME_TARGETS) {
    const min = await page.evaluate((sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return Math.min(Math.round(r.width), Math.round(r.height));
    }, selector);
    check(`${name} \u226544px`, min !== null && min >= 44, `${min}px`);
  }

  const owned = await page.evaluate(() =>
    [...document.querySelectorAll('button')]
      .filter(
        (b) =>
          b.querySelector('svg') &&
          !b.textContent.trim() &&
          !b.closest('.ant-pagination') &&
          !b.className.includes('ant-') &&
          b.id !== 'app-nav-toggle' &&
          b.id !== 'app-notif-toggle',
      )
      .map((b) => {
        const r = b.getBoundingClientRect();
        return {
          label: b.getAttribute('aria-label') || b.title || '?',
          min: Math.min(Math.round(r.width), Math.round(r.height)),
        };
      }),
  );
  const below = owned.filter((t) => t.min < 44);
  if (below.length) {
    console.log(
      '  \u00b7 sahifa boshqaruvlari 44px dan past (qaror, xato emas): ' +
        below.map((t) => `${t.label} ${t.min}px`).join(', '),
    );
  }
}

const asRole = (auth, role) => ({
  ...auth,
  state: { ...auth.state, user: { ...auth.state.user, role } },
});

const readSource = (name) =>
  readFileSync(new URL(name, import.meta.url), 'utf8');

function roleLists(source) {
  const lists = {};
  for (const m of source.matchAll(
    /const (\w+): readonly Role\[\] = \[([^\]]*)\]/g,
  )) {
    lists[m[1]] = m[2]
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
      .flatMap((part) =>
        part.startsWith('...')
          ? (lists[part.slice(3)] ?? [])
          : [part.slice(1, -1)],
      );
  }
  return lists;
}

function moduleAccess(source, lists) {
  const body = source.slice(
    source.indexOf('export const MODULE_ACCESS = {'),
    source.indexOf('} as const satisfies'),
  );
  const roles = (text) => {
    const inline = /^\[([\s\S]*)\]$/.exec(text.trim());
    if (!inline) return lists[text.trim()] ?? [];
    return inline[1]
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
      .flatMap((part) =>
        part.startsWith('...')
          ? (lists[part.slice(3)] ?? [])
          : [part.slice(1, -1)],
      );
  };

  const access = {};
  for (const m of body.matchAll(
    /(\w+): (?:'(authenticated)'|\{([\s\S]*?)\})/g,
  )) {
    if (m[2]) {
      access[m[1]] = 'authenticated';
      continue;
    }
    const view = /view:\s*(\[[^\]]*\]|\w+)/.exec(m[3]);
    const write = /write:\s*(\[[^\]]*\]|\w+)/.exec(m[3]);
    access[m[1]] = {
      view: roles(view?.[1] ?? '[]'),
      write: roles(write?.[1] ?? '[]'),
    };
  }
  return access;
}

const navItems = (source) =>
  [
    ...source.matchAll(
      /key: '([^']+)',\s*module: '([^']+)',[\s\S]*?section: '([^']+)'/g,
    ),
  ].map((m) => ({ key: m[1], module: m[2], section: m[3] }));

const ACCESS_SRC = readSource('../src/shared/access.ts');
const LISTS = roleLists(ACCESS_SRC);
const ACCESS = moduleAccess(ACCESS_SRC, LISTS);
const NAV = navItems(readSource('../src/layouts/nav.ts'));

if (!LISTS.ALL_ROLES?.length || !NAV.length || !ACCESS.catalog) {
  console.error(
    `access.ts / nav.ts could not be read: ${LISTS.ALL_ROLES?.length ?? 0} ` +
      `roles, ${NAV.length} nav items, ${Object.keys(ACCESS).length} modules.`,
  );
  process.exit(1);
}

const mayView = (moduleKey, role) =>
  ACCESS[moduleKey] === 'authenticated' ||
  ACCESS[moduleKey].view.includes(role);
const mayWrite = (moduleKey, role) =>
  ACCESS[moduleKey] !== 'authenticated' &&
  ACCESS[moduleKey].write.includes(role);

const verdict = (moduleKey, role) =>
  !mayView(moduleKey, role)
    ? 'denied'
    : mayWrite(moduleKey, role)
      ? 'write'
      : 'read';

const ROLE_CASES = LISTS.ALL_ROLES.map((role) => {
  const items = NAV.filter((n) => mayView(n.module, role));
  return {
    role,
    nav: items.map((n) => n.key),
    sections: [...new Set(items.map((n) => n.section))],
    catalog: verdict('catalog', role),
    prices: verdict('prices', role),
    warehouse: verdict('warehouse', role),
    create: !mayView('catalog', role)
      ? 'denied'
      : !mayWrite('catalog', role)
        ? 'read'
        : mayWrite('prices', role)
          ? 'priced'
          : 'plain',
  };
});

async function roleMatrix(browser, auth) {
  console.log('\nrol matritsasi — interfeys');

  for (const c of ROLE_CASES) {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
    });
    await seedSession(context, asRole(auth, c.role));
    const page = await context.newPage();
    await page.goto(`${APP}/`, { waitUntil: 'networkidle' });

    const seen = await page.evaluate(() => ({
      nav: [...document.querySelectorAll('[data-nav]')].map((e) =>
        e.getAttribute('data-nav'),
      ),
      sections: [...document.querySelectorAll('[data-section]')].map((e) =>
        e.getAttribute('data-section'),
      ),
    }));

    check(
      `${c.role} — nav`,
      seen.nav.join() === c.nav.join(),
      `ko'rindi: ${seen.nav.join() || "(bo'sh)"}`,
    );
    check(
      `${c.role} — bo'limlar`,
      seen.sections.join() === c.sections.join(),
      `ko'rindi: ${seen.sections.join() || "(bo'sh)"}`,
    );

    await page.goto(`${APP}/categories`, { waitUntil: 'networkidle' });
    const catalog = await page.evaluate(() => ({
      denied: !!document.querySelector('[data-screen="denied"]'),
      canAdd: !!document.querySelector('[data-action="add"]'),
    }));

    const actual = catalog.denied
      ? 'denied'
      : catalog.canAdd
        ? 'write'
        : 'read';
    check(
      `${c.role} — katalog ${c.catalog}`,
      actual === c.catalog,
      `topildi: ${actual}`,
    );

    await page.goto(`${APP}/prices`, { waitUntil: 'networkidle' });
    const prices = await page.evaluate(() => ({
      denied: !!document.querySelector('[data-screen="denied"]'),
      canAdd: !!document.querySelector('[data-action="add"]'),
    }));
    const priceVerdict = prices.denied
      ? 'denied'
      : prices.canAdd
        ? 'write'
        : 'read';
    check(
      `${c.role} — narxlar ${c.prices}`,
      priceVerdict === c.prices,
      `topildi: ${priceVerdict}`,
    );

    await page.goto(`${APP}/warehouse`, { waitUntil: 'networkidle' });
    const stock = await page.evaluate(() => ({
      denied: !!document.querySelector('[data-screen="denied"]'),
      canAdd: !!document.querySelector('[data-action="add"]'),
    }));
    const stockVerdict = stock.denied
      ? 'denied'
      : stock.canAdd
        ? 'write'
        : 'read';
    check(
      `${c.role} — ombor ${c.warehouse}`,
      stockVerdict === c.warehouse,
      `topildi: ${stockVerdict}`,
    );

    await page.goto(`${APP}/products/create`, { waitUntil: 'networkidle' });
    const create = await page.evaluate(() => ({
      denied: !!document.querySelector('[data-screen="denied"]'),
      steps: document.querySelectorAll('.ant-steps-item').length,
      writes: !!document.querySelector(
        '[data-action="next"], [data-action="create"]',
      ),
    }));
    const createVerdict = create.denied
      ? 'denied'
      : !create.writes
        ? 'read'
        : create.steps === 2
          ? 'priced'
          : 'plain';
    check(
      `${c.role} — yaratish ${c.create}`,
      createVerdict === c.create,
      `topildi: ${createVerdict} (qadamlar: ${create.steps})`,
    );

    await context.close();
  }
}

async function pageSize(browser, auth) {
  console.log('\nsahifa hajmi');

  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
  });
  await seedSession(context, auth);
  const page = await context.newPage();
  await page.goto(`${APP}/categories`, { waitUntil: 'networkidle' });
  await settleMotion(page);

  const rows = () =>
    page.evaluate(() => document.querySelectorAll('tbody tr').length);

  const before = await rows();
  if (before < 10) {
    check(
      "hajm tanlagichi — tekshirib bo'lmadi",
      false,
      `katalogda ${before} qator; bir sahifadan uzun ro'yxat kerak`,
    );
    await context.close();
    return;
  }

  check(
    'hajm tanlagichi — qidiruvsiz',
    !(await page.evaluate(
      () =>
        !!document.querySelector(
          '.ant-pagination-options .ant-select-show-search',
        ),
    )),
  );

  await page.locator('.ant-pagination-options .ant-select').click();
  await settle(page, 500);
  await page
    .locator('.ant-select-dropdown .ant-select-item-option', { hasText: '20' })
    .first()
    .click();
  await settle(page, 800);

  const after = await rows();
  check(
    "hajm 10 → 20 qatorni ko'paytiradi",
    after > before,
    `${before} → ${after}`,
  );

  await context.close();
}

async function guarded(browser, auth, width) {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    hasTouch: width < 1024,
  });
  await seedSession(context, auth);
  await context.route('**/api/**', (route) => {
    const request = route.request();
    const reads = ['GET', 'HEAD', 'OPTIONS'].includes(request.method());
    return reads || new URL(request.url()).pathname.includes('/auth/')
      ? route.continue()
      : route.abort('blockedbyclient');
  });
  return context;
}

const reply = (route, body, status = 200) =>
  route.fulfill({
    status,
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify(body),
  });

const apiGet = async (auth, path) => {
  const res = await fetch(`${API}${path}`, {
    headers: { authorization: `Bearer ${auth.state.accessToken}` },
  });
  if (!res.ok) throw new Error(`GET ${path}: ${res.status}`);
  return res.json();
};

const endpoint = (name) => (url) => url.pathname.endsWith(`/api/${name}`);

async function pick(page, select, count, from = 0) {
  await select.click();
  const menu = page
    .locator('.ant-select-dropdown:not(.ant-select-dropdown-hidden)')
    .last();
  await menu.waitFor();
  const options = menu.locator(
    '.ant-select-item-option:not(.ant-select-item-option-disabled)',
  );
  for (let i = from; i < from + count; i += 1) await options.nth(i).click();
  await page.keyboard.press('Escape');
  await settle(page);
}

async function describeGarment(page, scope, sizes) {
  await scope.locator('input.ant-input').first().fill('VerifyProbe');
  const multi = scope.locator('.ant-select-multiple');
  await pick(page, multi.nth(0), 1);
  await pick(page, multi.nth(1), sizes);
}

async function priceStepAndGrid(browser, auth) {
  console.log('\nnarx qadami va ochilish jadvali');

  const [sizes, colors] = await Promise.all([
    apiGet(auth, '/sizes'),
    apiGet(auth, '/colors'),
  ]);
  const context = await guarded(browser, auth, 1280);
  const page = await context.newPage();

  let sent = null;
  await page.route(endpoint('products/variants'), (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    sent = route.request().postDataJSON();
    const now = new Date().toISOString();
    const product = {
      id: 990001,
      name: 'VerifyProbe',
      translations: {},
      code: null,
      categoryId: null,
      brandId: null,
      notes: null,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    let id = 990100;
    const variants = colors.slice(0, 2).flatMap((color) =>
      sizes.slice(0, 2).map((size) => ({
        id: id++,
        productId: product.id,
        sizeId: size.id,
        colorId: color.id,
        color2Id: null,
        sku: `VP-${id}`,
        isActive: true,
        size,
        color,
        color2: null,
      })),
    );
    return reply(route, { product, variants, priced: 0 }, 201);
  });

  await page.goto(`${APP}/warehouse/opening`, { waitUntil: 'networkidle' });
  await page.locator('[data-action="add"]').click();
  const modal = page.locator('.ant-modal-container');
  await modal.waitFor();
  await settleMotion(page);

  await describeGarment(page, modal, 3);
  await modal.locator('[data-action="next"]').click();
  await settle(page);

  const numbers = modal.locator('.ant-input-number-input');
  const row = (i, half) => numbers.nth(3 + i * 2 + (half === 'price' ? 1 : 0));

  await row(0, 'cost').fill('300');
  await row(0, 'price').fill('400');
  await numbers.nth(0).fill('500');
  await numbers.nth(2).fill('650');
  await modal.locator('[data-action="bulk-apply"]').click();
  await settle(page);

  check(
    "ommaviy narx — qo'lda yozilgan qator saqlanadi",
    (await row(0, 'cost').inputValue()) === '300',
    `XS tannarxi: ${await row(0, 'cost').inputValue()}`,
  );
  check(
    "ommaviy narx — qolgan qatorlar to'ldiriladi",
    (await row(1, 'cost').inputValue()) === '500',
    `M tannarxi: ${await row(1, 'cost').inputValue()}`,
  );
  check(
    'ommaviy narx — saqlangani aytiladi',
    (await page.locator('.ant-message-notice').count()) > 0,
  );

  await row(1, 'price').fill('');
  await settle(page);
  const create = modal.locator('[data-action="create"]');
  const flagged = await row(1, 'price').evaluate(
    (input) =>
      !!input.closest('.ant-input-number')?.className.includes('status-error'),
  );
  check(
    "yarim qator — Create to'xtaydi va bo'sh katak belgilanadi",
    (await create.isDisabled()) &&
      flagged &&
      (await modal.locator('.ant-alert-warning').count()) > 0,
    `disabled=${await create.isDisabled()}, katak=${flagged}`,
  );

  await row(1, 'price').fill('650');
  await settle(page);
  await create.click();
  await modal.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  await settle(page, 600);

  check(
    "so'rov — har qator o'z narxi bilan ketadi",
    JSON.stringify(sent?.prices?.rows.map((r) => [r.cost, r.price])) ===
      JSON.stringify([
        [300, 400],
        [500, 650],
        [500, 650],
      ]),
    JSON.stringify(sent?.prices?.rows),
  );

  const cells = page.locator('input[id^="qty-"]');
  await cells.first().waitFor({ timeout: 5000 });
  const firstId = await cells.nth(0).getAttribute('id');
  const belowId = await cells.nth(2).getAttribute('id');
  await cells.nth(0).click();
  await page.keyboard.type('5');
  await page.keyboard.press('ArrowDown');
  await settle(page);

  check(
    "jadval — ArrowDown qoldirilgan katakni o'zgartirmaydi",
    (await page.locator(`#${firstId}`).inputValue()) === '5',
    `qiymat: ${await page.locator(`#${firstId}`).inputValue()}`,
  );
  check(
    "jadval — ArrowDown fokusni pastga o'tkazadi",
    (await page.evaluate(() => document.activeElement?.id)) === belowId,
  );

  await context.close();
}

async function issueShelf(browser, auth) {
  console.log('\nchiqim — javondagi qoldiq');

  const stocked = await apiGet(
    auth,
    '/warehouse-balances?inStock=true&limit=1',
  );
  const balance = stocked.rows[0];
  if (!balance) {
    check("javon — tekshirib bo'lmadi", false, "qoldig'i bor variant yo'q");
    return;
  }

  const context = await guarded(browser, auth, 1280);
  const page = await context.newPage();
  await page.route(endpoint('warehouse-balances'), (route) =>
    reply(route, { rows: [], total: 0 }),
  );

  await page.goto(`${APP}/warehouse/issue`, { waitUntil: 'networkidle' });
  await page.locator('ol li .ant-select').first().click();
  await page.keyboard.type(balance.variant.sku);
  await page
    .locator('.ant-select-dropdown:not(.ant-select-dropdown-hidden)')
    .locator('.ant-select-item-option')
    .first()
    .waitFor();
  await page.keyboard.press('Enter');
  await settle(page, 800);

  const shown = await page
    .locator('ol li span.tabular-nums')
    .first()
    .textContent()
    .catch(() => '');
  check(
    'javon — qoldiq variantning o‘zidan o‘qiladi',
    Number(shown?.replace(/\D/g, '')) === balance.qty,
    `ekranda "${shown}", API: ${balance.qty}`,
  );

  await context.close();
}

async function phoneLists(browser, auth) {
  console.log('\ntelefon ro‘yxatlari');

  const context = await guarded(browser, auth, 375);
  const page = await context.newPage();

  const offsets = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.endsWith('/warehouse-movements')) {
      offsets.push(Number(url.searchParams.get('offset') ?? 0));
    }
  });

  await page.goto(`${APP}/warehouse/movements`, { waitUntil: 'networkidle' });
  const { total } = await apiGet(auth, '/warehouse-movements?limit=1');
  const pager = page.locator('.ant-pagination').last();
  await pager.locator('.ant-pagination-item').first().waitFor();
  const pages = await pager.locator('.ant-pagination-item').count();

  check(
    'harakatlar — telefonda barcha sahifalar',
    total > 20 ? pages >= 2 : false,
    total > 20 ? `${total} ta, ${pages} sahifa` : `faqat ${total} ta harakat`,
  );
  if (pages >= 2) {
    await pager.locator('.ant-pagination-item-2').click();
    await settle(page, 800);
    check(
      "harakatlar — 2-sahifa serverdan so'raladi",
      offsets.some((o) => o > 0),
      `offsetlar: ${offsets.join(',')}`,
    );
  }

  await page.goto(`${APP}/products`, { waitUntil: 'networkidle' });
  await page
    .locator('.divide-y > div')
    .first()
    .click({ position: { x: 24, y: 18 } });
  await settle(page, 600);
  check(
    'mahsulotlar — kartaga bosish uni ochadi',
    /\/products\/\d+$/.test(new URL(page.url()).pathname),
    new URL(page.url()).pathname,
  );
  await context.close();

  const desk = await guarded(browser, auth, 1280);
  const table = await desk.newPage();
  await table.goto(`${APP}/products`, { waitUntil: 'networkidle' });
  await table.locator('tbody tr button[title]').first().click();
  await table.waitForURL(/\/products\/\d+$/);
  await table.goBack();
  await settle(table, 600);
  check(
    "mahsulotlar — › dan keyin «Orqaga» ro'yxatga qaytadi",
    new URL(table.url()).pathname === '/products',
    new URL(table.url()).pathname,
  );
  await desk.close();
}

async function partialGenerate(browser, auth) {
  console.log('\nvariant qo‘shish — qisman xato');

  const [product] = await apiGet(auth, '/products');
  const context = await guarded(browser, auth, 1280);
  const page = await context.newPage();

  let posts = 0;
  await page.route(endpoint('product-variants'), (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    posts += 1;
    return posts === 1
      ? reply(route, { created: 2, skipped: 0, variants: [] }, 201)
      : reply(route, { statusCode: 409, message: 'SKU taken' }, 409);
  });
  let refetched = false;
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (
      posts > 0 &&
      request.method() === 'GET' &&
      url.pathname.endsWith('/product-variants') &&
      url.searchParams.get('productId') === String(product.id)
    ) {
      refetched = true;
    }
  });

  await page.goto(`${APP}/products/${product.id}/edit`, {
    waitUntil: 'networkidle',
  });
  const multi = page.locator('.ant-select-multiple');
  await pick(page, multi.nth(0), 1, 0);
  await pick(page, multi.nth(1), 1);
  await page.locator('[data-action="add-group"]').click();
  await settle(page);
  await pick(page, multi.nth(2), 1, 1);
  await pick(page, multi.nth(3), 1);

  const generate = page.locator('[data-action="generate"]');
  await generate.click();
  await page.locator('.ant-message-notice').first().waitFor();
  await settle(page, 800);

  check(
    "qisman xato — tugma xatodan keyin darhol bo'shaydi",
    !(await generate.getAttribute('class'))?.includes('ant-btn-loading'),
  );

  check(
    'qisman xato — tushgan guruh sanaladi',
    (
      (await page
        .locator('output')
        .textContent()
        .catch(() => '')) ?? ''
    ).includes('2'),
  );
  check(
    'qisman xato — faqat tushmagan guruh qoladi',
    (await page.locator('.ant-select-multiple').count()) === 2,
    `${(await page.locator('.ant-select-multiple').count()) / 2} ta guruh`,
  );
  check("qisman xato — variantlar ro'yxati yangilanadi", refetched);

  await context.close();
}

async function retiredNames(browser, auth) {
  console.log('\narxivlangan kategoriya');

  const [[product], categories] = await Promise.all([
    apiGet(auth, '/products'),
    apiGet(auth, '/product-categories?includeInactive=true'),
  ]);
  const retired = categories[0];
  const names = [retired.name, ...Object.values(retired.translations ?? {})];

  const context = await guarded(browser, auth, 1280);
  const page = await context.newPage();
  await page.route(endpoint(`products/${product.id}`), async (route) => {
    const res = await route.fetch();
    reply(route, { ...(await res.json()), categoryId: retired.id });
  });
  await page.route(endpoint('product-categories'), async (route) => {
    const all = new URL(route.request().url()).searchParams.has(
      'includeInactive',
    );
    const rows = categories.map((c) =>
      c.id === retired.id ? { ...c, isActive: false } : c,
    );
    reply(route, all ? rows : rows.filter((c) => c.isActive));
  });

  await page.goto(`${APP}/products/${product.id}`, {
    waitUntil: 'networkidle',
  });
  const fact = (
    await page.locator('dl > div').nth(1).locator('dd').textContent()
  )?.trim();
  check(
    "ko'rish sahifasi — arxivdagi kategoriya nomi bilan",
    names.includes(fact),
    `"${fact}"`,
  );

  await page.goto(`${APP}/products/${product.id}/edit`, {
    waitUntil: 'networkidle',
  });
  const picked = (
    await page.locator('form .ant-select').first().innerText()
  ).trim();
  check(
    'tahrirlash — tanlagichda raqam emas, nom',
    names.includes(picked),
    `"${picked}"`,
  );

  await context.close();
}

async function breakpoints(browser, auth) {
  console.log('\nbreakpointlar');

  const cases = [
    { width: 375, layout: 'stacked', pad: '0px', rail: false },
    { width: 768, layout: 'table', pad: '0px', rail: false },
    { width: 1280, layout: 'table', pad: '248px', rail: true },
  ];
  for (const c of cases) {
    const context = await browser.newContext({
      viewport: { width: c.width, height: 820 },
      hasTouch: c.width < 1024,
    });
    await seedSession(context, auth);
    const page = await context.newPage();
    await page.goto(`${APP}/users`, { waitUntil: 'networkidle' });
    await settleMotion(page);
    const s = await shell(page);
    check(
      `${c.width}px — ${c.layout}`,
      s.layout === c.layout,
      `layout=${s.layout}`,
    );
    check(
      `${c.width}px — kontent padding ${c.pad}`,
      s.contentPaddingLeft === c.pad,
      `padding=${s.contentPaddingLeft}`,
    );
    check(
      `${c.width}px — scrim ${c.rail ? 'yashirin' : 'mavjud'}`,
      s.scrimHidden === c.rail,
      `scrimHidden=${s.scrimHidden}`,
    );
    check(
      `${c.width}px — gorizontal toshish yo'q`,
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    );
    await context.close();
  }
}

const ONLY = process.env.VERIFY_ONLY?.split(',');
const chosen = (groups) =>
  ONLY ? groups.filter((g) => ONLY.includes(g.name)) : groups;

async function main() {
  const auth = await signIn('verify');
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const context = await browser.newContext({
      viewport: { width: 375, height: 812 },
      hasTouch: true,
    });
    await seedSession(context, auth);
    const page = await context.newPage();

    for (const group of chosen([
      drawerFlows,
      drawerExits,
      dropdownMotion,
      touchTargets,
    ])) {
      try {
        await group(page);
      } catch (error) {
        check(
          `${group.name} — guruh yiqildi`,
          false,
          error.message.split('\n')[0],
        );
      }
    }
    await context.close();

    for (const group of chosen([
      roleMatrix,
      pageSize,
      priceStepAndGrid,
      issueShelf,
      phoneLists,
      partialGenerate,
      retiredNames,
      breakpoints,
    ])) {
      try {
        await group(browser, auth);
      } catch (error) {
        check(
          `${group.name} — guruh yiqildi`,
          false,
          error.message.split('\n')[0],
        );
      }
    }
  } finally {
    await browser.close();
  }

  const failed = results.filter((r) => !r.pass);
  console.log(
    `\n${results.length - failed.length}/${results.length} o'tdi` +
      (failed.length ? ` — ${failed.length} yiqildi` : ''),
  );
  if (failed.length) process.exit(1);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
