# Faza 2 — Katalog, Tayyor Mahsulot Ombori va Narxlar Ro'yxati

> **Holat:** Dizayn muhrlangan 2026-08-17 — qurishga tayyor
> **Oxirgi yangilanish:** 2026-08-17
> **Stack:** NestJS 11 · PostgreSQL 18 · TypeORM · Zod (`nestjs-zod`) · React 19 admin (`apps/admin`)
> **Bog'liq:** `../BUSINESS_PLAN.md` (§4.6–4.8, §8), `./PHASE_1_MATERIAL_WAREHOUSE.md` (ledger naqshi), `./PHASE_0_FOUNDATION.md` (§6 avtorizatsiya matritsasi)
> **Eslatma:** Bu tarjima; asl (canonical) hujjat — `PHASE_2_FINISHED_GOODS.md`.

---

## 1. Maqsad

Qanday kiyimlar borligini, har biridan omborda nechta turganini, holati qandayligini va necha pulga sotilishini bilish. Egasining 2026-08-08 dagi qarori buni Faza 1 dan oldinga surdi: ustaxonaga matosi kuzatilishidan avval kiyimi sanalgan va narxlangan bo'lishi kerak.

Keyingi har bir faza shu faza yaratgan narsadan o'qiydi — ishlab chiqarish (Faza 3) shu ledgerga yozadi, savdo (Faza 5) undan qoldiq va narxni o'qiydi.

---

## 2. Qamrov

**Qamrovda**

- Mahsulot katalogi: mahsulotlar, o'lchamlar, ranglar, variantlar (SKU = mahsulot + o'lcham + rang)
- **Tarixi bilan narxlar ro'yxati** — har variantga bitta sotuv narxi, Money turida (UZS/USD), faqat qo'shiladi, shuning uchun o'tmishdagi narxlar javobsiz qolmaydi
- O'zgarmas `warehouse_product_movements` ledgeri: **IN / OUT / ADJUSTMENT**
- ~~Sifat darajalari **A / BRAK**~~ — **kechiktirildi** (egasining qarori 2026-08-23, §11 #17). Darajalar so'ralmaguncha qoldiq har variantga bitta son
- Har variant uchun o'rtacha tortilgan tannarx, UZS va USD da parallel yuritiladi
- Boshlang'ich qoldiq kiritish (ishlab chiqarish yo'q paytda birinchi tovar qanday kiradi)
- Inventarizatsiya → ADJUSTMENT
- Boshqaruv paneli: qoldiq soni, qoldiq qiymati, kam qolgan tovarlar, so'nggi harakatlar

**Qamrovdan tashqarida (maqsad emas)**

- Material ombori (→ Faza 1) — undan faqat `ExchangeRate` olinadi
- BOM / ishlab chiqarishdan avtomatik tannarx (→ Faza 3); hozircha tannarx qo'lda kiritiladi
- Yetkazib beruvchilardan xarid hujjatlari (→ Faza 1 `Supplier` ni olib keladi); tovar boshlang'ich qoldiq orqali yoki keyinroq ishlab chiqarish orqali kiradi
- Bir nechta narx darajasi (ulgurji/chakana) — egasining qarori 2026-08-08: **bitta narx**. Keyin ikkinchi darajani qo'shish migratsiya demakdir; qabul qilingan.
- **Chegirmalar va tannarxdan past sotish** — bular *bitimga* tegishli, mahsulotga emas. Narxlar ro'yxati "bu kiyim qancha turadi?" degan savolga javob beradi; `order_lines` (Faza 5) esa "biz aslida qancha oldik?" degan savolga (D15)
- Ikkinchi ustama turi, `MARGIN` (tannarxdan emas, narxdan foiz) — hali so'ralmagan (§11)
- Rasmlar va ko'p omborlilik — haqiqiy foydalanishdan keyin qayta ko'riladi. *(Shtrix-kodlar dastlab shu yerda edi, keyin qamrovga olindi: 2026-08-20 da loyihalanib qurildi, qarang `docs/superpowers/specs/2026-08-18-barcode-architecture-design.md`.)*

---

## 3. Bu yerda qo'llanilgan muhrlangan qarorlar

| #   | Qaror | Manba |
|-----|-------|-------|
| D1  | Money naqshi: har bir pul qiymati yozish paytida `{currency, amount, rate}` bo'lib muzlatiladi; retroaktiv qayta baholash yo'q | Biznes-reja §4.7 |
| D2  | Tannarx = **o'rtacha tortilgan**, UZS va USD da parallel yuritiladi — bu chindan ikki xil fakt, chunki ularni bitta kurs bog'lamaydi | §4.8 |
| D3  | Ledger o'zgarmas; tuzatishlar — inkor qiluvchi yozuvlar, hech qachon tahrir emas | §4.6 |
| D4  | Qoldiq hech qachon manfiy bo'lmasin — o'sha variantning joriy qoldig'idan katta OUT rad etiladi. *(Darajalar kechiktirilgan ekan, donadorlik — variant; ular qaytganda yana (variant, daraja) bo'ladi)* | Faza 1 D5, o'sha qoida |
| D5  | Bu fazada tannarx **qo'lda** kiritiladi va har bir qator **tannarx qayerdan kelganini** (`cost_source`) yozib qo'yadi, shunda Faza 3 ning hisoblangan tannarxlari taxminlar bilan jimgina aralashib ketmaydi | egasining qarori 2026-08-08 |
| D6  | *(Darajalar bilan birga kechiktirildi — §11 #17.)* Qoldiq **(variant, daraja)** bo'yicha; tannarx **variant** bo'yicha — BRAK kiyim A kiyim bilan bir xil material yegan, shuning uchun tannarxi ham bir xil, faqat narxi farq qiladi | shu hujjat |
| D7  | O'lchamlar va ranglar — **ma'lumotnoma jadvallari**, erkin matn emas — erkin matn bir hafta ichida "qora" / "Qora" / "чёрный" ga aylanadi | shu hujjat |
| D8  | Katalog nomlari `products` / `product_variants`, **`product_models` emas**. `Model` — ORM lug'ati va kodda to'qnashadi (`ProductModelsService`, `model.modelId`); `products` allaqachon yozilgan `product_categories` ga mos va keyingi har bir integratsiya gapiradigan universal atama | egasining qarori 2026-08-17 |
| D9  | Ombor **faqat** `product_variants.id` ga murojaat qiladi, hech qachon `products.id` ga emas. Qoldiq — jismoniy narsa: javonda M/qora turadi, "Ko'ylak-01" emas — va D4 mahsulot darajasida *bajarib bo'lmaydi* (2×M + 8×L ko'rinishidagi 10 dona 5×M buyurtmani tasdiqlab yuborardi) | 2026-08-17 |
| D10 | Ombor jadvallari `warehouse_product_*` prefiksi bilan. Bu yerda `product` — **sifatlovchi**, ya'ni *qaysi* ombor, FK nishoni emas. Faza 1 ning material ombori `warehouse_material_*` bo'ladi, ikkalasi simmetrik shakl oladi | egasining qarori 2026-08-17 |
| D11 | Ledger qatorlari — **`movements`**, `transactions` emas. Ularni yozadigan har bir servis buni `dataSource.transaction()` ichida qiladi, u yerda bu so'z allaqachon boshqa narsani anglatadi | 2026-08-17 |
| D12 | Qoldiq **o'zining hosila jadvalida** yashaydi, daraja esa — qaytganda — **qator**, ustun emas. Aynan shu uni kechiktirishni arzon qiladi: hosila jadvalni qayta kalitlash — truncate va qayta qurish. Daraja-ustun bo'lsa, uchinchi daraja (2-sort, tikuvchilikda real) har bir so'rovga tegadigan migratsiyaga aylanadi; katalog jadvalidagi hosila ma'lumotni truncate qilib qayta qurib bo'lmaydi, §6 dagi to'g'rilik kafolatini esa aynan shu isbotlanadigan qiladi | 2026-08-17 |
| D13 | Narxlar ro'yxati — **tarixi bilan, faqat qo'shiladi**; `price` — yagona hokim. `markup_fixed` / `markup_percent` — qayta quriladigan keshlar, backend hisoblaydi, va faqat-qo'shish qoidasi ularga tegishli emas | egasining qarori 2026-08-17 |
| D14 | **CHECK cheklovlari ham, generated ustunlar ham yo'q.** Barcha hisob va tekshiruv backendda; baza faktlarni saqlaydi, tuzilmani ta'minlaydi (`NOT NULL`, FK, indekslar) va boshqa hech narsa. Bu mavjud kod bazasiga mos, unda ikkalasi ham yo'q | egasining qarori 2026-08-17 |
| D15 | Narxlar ro'yxatida **faqat ro'yxat narxlari**. Chegirmalar, kelishilgan narxlar va tugatish savdolari — buyurtma qatorining xususiyati, kiyimniki emas | egasining qarori 2026-08-17 |
| D17 | Kiyimda **bitta yoki ikkita rang** bo'ladi, ko'p emas. Juftlik variantda `color_id` + `color2_id` (nullable) bo'lib turadi, `colors` dagi kombinatsiya qatori **emas**. Nomlar tartibli, ierarxik emas: namuna bir rang uchun to'liq doira, ikki rang uchun teng 50/50 bo'linish, shuning uchun hech bir rang bo'ysunuvchi emas va hech bir ustun buni nazarda tutmasligi kerak. Tartib baribir muhim — u rang doiraning qaysi yarmini olishini hal qiladi, shuning uchun `(qora, oq)` va `(oq, qora)` — turli variantlar. Bu yana "qora bor hamma narsani ko'rsat" degan savolni oddiy `color_id = X OR color2_id = X` qiladi; kombinatsiya qatori esa qorani "Qora-Oq" degan noshaffof yozuv ichiga yashirgan bo'lardi | egasining qarori 2026-08-17 |
| D16 | Ma'lumotnoma nomlari birinchi kundan ko'p tilli. **`name`** — unique kalit va SKU quriladigan manba; **`translations jsonb`** — barcha ko'rsatiladigan nomlar, **`uz` ham kiradi**. Bitta qisqa satrning takrorlanishi ataylab: bu barcha lokallarni simmetrik saqlaydi, shuning uchun bitta saralash ifodasi, bitta forma va hech bir chizish yo'lida istisno yo'q. `ReferenceService` yozishda `translations.uz` ni `name` ga tenglaydi, keyin ular ajralishi mumkin, chunki ular turli ish qiladi. To'rtinchi til migratsiyasiz keladi | egasining qarori 2026-08-17 |
| D18 | **Brend — ma'lumotnoma jadvali** (`brands`), matn ustuni emas, va `products.brand_id` **nullable**. Ustaxona ham o'zi tikadi, ham sotib olingan tayyor mahsulotni qayta sotadi, shuning uchun brend — filtr va hisobot o'lchami — erkin matn esa bir hafta ichida "Adidas" / "adidas" / "Addidas" ga parchalanadi, keyin buni hech bir filtr birlashtira olmaydi (D7, o'lchamlar va ranglar bilan bir xil mulohaza). Nullable, chunki o'z ishlab chiqarish — asosiy holat: `NOT NULL` o'zimiz tikkan har bir kiyimga soxta qator qo'shishga majburlardi. Brend SKU ga **kirmaydi** — u har bir kodni `product_id` allaqachon olib yurgan fakt bilan uzaytirardi. Unda **`translations` ham yo'q**, bu uni `ReferenceService` dan tashqariga chiqaradi: `BrandsService` mustaqil, `ProductsService` bilan bir shaklda | egasining qarori 2026-08-21 |
| D19 | Ombor jadvallari **§5.3 ni olti joyda o'zgartiradi**, har biri chunki ikkita muhrlangan qaror muhrlangan shaklda birga tura olmadi: harakat ikkala valyuta qiymatini saqlaydi (D2 ularni bog'laydigan kurs yo'q deydi); `warehouse_product_costs` jamini saqlab, o'rtachani hosil qiladi (saqlangan o'rtacha yozilgan yig'indidan cheksiz uzoqlashadi); `cost_source` ga `DERIVED` qo'shiladi; `ref_type`/`ref_id` ko'rsatadigan `warehouse_product_documents` jadvali paydo bo'ladi; harakatlar biznes `date` ini olib yuradi, ledger esa hamon `id` bo'yicha tartiblanadi; va `REGRADE` hujjat turiga aylanadi. Mulohaza va o'lchovlar `docs/superpowers/specs/2026-08-22-warehouse-implementation.md` da | implementatsiya 2026-08-22, egasining ko'rigi kerak |

### Dizayn ko'rigi — 2026-08-17

Ma'lumot modeli birorta qismi qurilishidan avval boshdan-oyoq ko'rib chiqildi. Nima o'zgardi va nima ko'rilib rad etildi:

| Ko'rilgan | Nega rad etildi |
|-----------|-----------------|
| Ota nom sifatida `product_models` / `styles` / `garments` | `model` ORM lug'ati bilan to'qnashadi; `styles` fullstack repoda CSS bilan to'qnashadi; `garments` sxemani kiyimga qulflab qo'yadi |
| O'lcham/rangni ombor qatorining ustuni qilish, `product_variants` jadvalisiz | Narx, SKU, `min_stock` va faollashtirish — hammasi variant donadorligida yashaydi, shuning uchun variant jadvali `price_list (product_id, size_id, color_id, …)` bo'lib qaytadi — o'sha jadval, faqat kechroq va yomonroq. Yana: o'lcham×rang kombinatsiyasini hech bir FK tekshira olmasdi, matritsa bo'yicha ommaviy yaratish va ishlab chiqarish buyurtmasi ko'rsatadigan joysiz qolardi |
| `product_variants` ga `current_stock_a` / `current_stock_brak` ustunlari | Enum-ustun-nomi sifatida; uchinchi daraja migratsiyaga aylanadi; va katalog jadvalini truncate qilib bo'lmaydi, shuning uchun "keshlangan = qayta hisoblangan" kafolati isbotlanmaydi |
| Bozor narxlari uchun `MANUAL` ustama turi | Bozor narxlashini usiz ham ifodalash mumkin (`price` to'g'ridan-to'g'ri yoziladi), tugatish/zarariga sotish esa buyurtmaga tegishli (D15) |
| `markup_type` + `markup_value` (tagged union) | Tur faqat ommaviy qayta narxlash taklifi uchun kerak edi, ustama esa *siyosat* bo'lib chiqdi — joriy va o'zgaruvchan — har qatorga muzlatishga arzigulik fakt emas |
| `markup_percent` / `markup_fixed` ni o'zaro istisno nullable ustunlar qilish | Kerak bo'lgani bu emas: ikkalasi ham doim to'ldiriladi, bitta foydaning ikki ko'rinishi sifatida |
| Ustama keshlari uchun `GENERATED ALWAYS AS … STORED` | Uzoqlashishni jismonan imkonsiz qilardi, lekin hisobni bazaga ko'chiradi (D14) va kod bazasidagi birinchi generated ustun bo'lardi |
| Har bir pul qatorida muzlatilgan `uzs_value` / `usd_value` | `{currency, amount, rate}` dan hosil qilinadi, uchalasi ham muzlatilgan. Bitta konvertatsiya yordamchisi qoidasi bilan ushlab turiladi (§4.7) |
| Muzlatilgan kursni `exchange_rates` qatori va sanasiga bog'laydigan kompozit FK | Qiymati allaqachon qatorga ko'chirilgan *ko'rsatkichni* qo'riqlaydi; nusxa — hokim |
| `name_uz` / `name_ru` / `name_en` ustunlari | To'rtinchi til har bir jadval, DTO va formaga migratsiya bo'ladi. Battari: uchta nullable ustun bo'yicha `UNIQUE` dublikatlarni jimgina o'tkazadi — PostgreSQL da NULL lar hech qachon to'qnashmaydi, shuning uchun yarim tarjima qilingan ikki qator ham o'tib ketadi |
| Har bir ma'lumotnoma jadvaliga alohida `*_translations` jadvali | Har bir dropdown o'qishida JOIN, ichma-ich yuklashlarda ko'payib boradi (mahsulot → variant → rang) — va kod bazasidagi eng toza sinf `ReferenceService<T>` tarjimadan xabardor CRUD talab qilardi |
| JSON da `uz` **yo'q**, `name` o'zbekcha ko'rsatiladigan qiymat vazifasini ham bajaradi | Avval tanlandi, keyin o'sha kuni egasi bekor qildi. U ikki xil saralash ifodasini talab qilardi — o'zbekcha uchun `ORDER BY name`, ruscha uchun `COALESCE(translations->>'ru', name)` — va bitta lokalni har bir chizish yo'lida va har bir formada istisno qilardi. `uz` ni RU/EN yonida saqlash har qatorga bitta takroriy qisqa satr turadi va bir xil o'qish, saralash va formani beradi |
| Lokal-birinchi ichma-ichlik, `{"ru":{"name":…}}` | Bugun faqat `name` tarjima qilinadi. `description` kelganda JSON ni qayta shakllantirish — bir necha o'nlab qator ustidagi *ma'lumot* migratsiyasi, `ALTER TABLE` yo'q |
| Ikki rangli kombinatsiyani alohida `colors` qatori qilish (`hex` + `hex2`, masalan "Qora-Oq") | Avval tavsiya qilindi, keyin o'sha kuni bajarolmaydigan talab tufayli qaytarib olindi: "qora" bo'yicha filtr tarkibida qora bor ikki rangli kiyimlarni ham qaytarishi kerak, kombinatsiya qatori esa tarkibiy qismlarini bitta noshaffof id ortiga yashiradi. Uni yamash — kombinatsiya qatoriga asosiy ranglariga FK berish — bitta jadvalga ikki tur qator solardi, filtrni uch tomonlama `OR` qilardi va variant darajasidagi juftlikning har bir muammosini saqlab qolardi |
| Ustun nomi sifatida `locale` | Lokal — bu `'ru'`; lokal bo'yicha kalitlangan nomlar xaritasi esa lokal emas. `translations` — o'xshash har bir tizim ishlatadigan atama |
| Pul arifmetikasi uchun `decimal.js` | Avval o'lchandi: 200 dan ortiq inkremental o'rtacha tortilgan qayta hisobda float aniq o'nlik arifmetikadan 1.9 × 10⁻⁹ so'mga uzoqlashdi — 2 xonagacha yaxlitlangandan keyin bir xil. 30 qatorlik `src/shared/money.ts` haqiqiy ehtiyojni qoplaydi (`numeric` PostgreSQL dan `string` bo'lib keladi). Agar Faza 5 dagi solishtirish testi bir tiyinga farq qilsa — qayta ko'riladi |

---

## 4. Faza 1 dan olingan

Erta faqat bitta jadval kerak:

**`exchange_rates`** — `id`, `date` (unique), `rate`, `source` (`MANUAL` | `CBU`). Har sanaga bitta kurs. Kerak, chunki narxlar va tannarxlar Money turida va yozish paytida kursni muzlatishi shart.

Ustun `rate` deb ataladi, `rate_uzs_per_usd` emas: jadval nomi allaqachon *exchange* deydi, `{currency, amount, rate}` esa §4.7 dagi Money naqshining yozilishi. Yo'nalish — **bir USD necha UZS oladi** — entity da hujjatlashtirilgan va `src/shared/money.ts` da bir marta kodlangan. Kod bazasida boshqa hech narsa kursga ko'paytirmaydi va bo'lmaydi.

`Unit` **kerak emas**: kiyim donada sanaladi. `Supplier` tovarni ishlab chiqarish emas, sotib olish mumkin bo'lgunicha kerak emas.

---

## 5. Ma'lumot modeli

Miqdorlar — butun donalar: `integer`. Pul §4.7 ga bo'ysunadi.

### 5.1 Katalog — nima mavjud

To'rtta ma'lumotnoma jadvalidan uchtasi bitta shaklni bo'lishadi: `name` + `translations` (D16). `brands` — istisno, quyida.

**`product_categories`** — yengil guruhlash (ko'ylak, shim, kurtka…): `id`, `name`, `translations`, `is_active`. *Yozilgan.*

**`brands`** — kiyimni kim tikkan ("Adidas", "Zara"): `id`, `name`, `logo` (ixtiyoriy saqlash kaliti — fayl diskda turadi, qatorda emas), `is_active`. **`translations` yo'q**: brend nomi — atoqli ot va har bir lokalda bir xil yoziladi, shuning uchun ustun `name` ning nusxasini uch joyda saqlagan bo'lardi, boshqa hech narsa emas (D18). O'z ishlab chiqarish uchun `products.brand_id` `NULL` bo'lib qoladi, sotib olingan tovar uchun to'ldiriladi. *Yozilgan.*

**`sizes`** — `id`, `name` ("S", "M", "46"), `translations`, `sort_order`, `is_active`. Tartiblangan, chunki "S, M, L, XL" alifbo bo'yicha saralanmasligi kerak. Bu yerda `translations` odatda bo'sh — o'lchamlar tildan xoli — va bu bo'shlik `sizes` ni har bir chizish yo'li istisno qiladigan yagona jadval qilishdan arzonroq. *Yozilgan.*

**`colors`** — `id`, `name` ("Qora"), `translations` (`{"ru":"Чёрный","en":"Black"}`), `hex` (ixtiyoriy, UI dagi namuna uchun), `is_active`. *Yozilgan.*

**Nomlar qanday ishlaydi (D16).** Ikki ustun, ikki vazifa:

```
name          →  unique kalit · SKU manbasi · hech qachon ko'rsatilmaydi
translations  →  barcha ko'rsatiladigan nomlar, uz ham    {"uz":"Qora","ru":"Чёрный","en":"Black"}
```

`ReferenceService` yaratishda `translations.uz` ni `name` ga tenglaydi, shuning uchun oddiy holatda qo'shimcha yozish shart emas. Keyin ular erkin ajralishi mumkin — `name = "Qora"` bo'lib `translations.uz = "Qora rang"` bo'lishi qonuniy, chunki biri kalit, ikkinchisi yorliq. Yolg'iz `name` ni o'zgartirish yorliqni **qayta yozmaydi**; `uz` faqat tarjimalar ham o'sha patchning bir qismi bo'lganda qayta tenglashtiriladi.

Yechish — bitta yordamchi, `src/shared/i18n/locales.ts` dagi `displayName(row, locale)`, so'ralgan → `uz` → `name` tartibida orqaga chekinadi. O'sha fayldagi `LOCALES` — jo'natilayotgan tillarning yagona ro'yxati. DTO ning `.strict()` i noma'lum lokal kalitini rad etadi — bu `jsonb` ustun o'zi bera olmaydigan yagona kafolat, ya'ni D14 kamchilik emas, mo'ljallanganday ishlayapti.

Rejalashtirishga arzigulik ikki oqibat:

- **`PATCH` `translations` ni butunlay almashtiradi, birlashtirmaydi.** API to'liq obyektni qaytaradi va forma barcha lokalni birdan tahrirlaydi, shuning uchun almashtirish ham soddaroq, ham UI aslida nazarda tutgan narsa.
- **Saralash o'quvchining tiliga bog'liq**, lekin barcha lokal uchun bitta ifoda bilan:

  ```sql
  ORDER BY COALESCE(translations->>$locale, translations->>'uz')
  ```

  Ma'lumotnoma jadvallari kichik va sahifalanmagan, shuning uchun ularni frontend saralaydi. Sahifalangan ro'yxatlar (`products`) `?locale=` parametrini olishi shart, aks holda rus tilida o'qiydigan foydalanuvchi saralanmagandek ko'rinadigan ro'yxatni ko'radi.

**`products`**

| Ustun | Izoh |
|-------|------|
| `id`, `name`, `translations` | "Ko'ylak-01" + RU/EN (D16) |
| `code` (unique, ixtiyoriy) | artikul, masalan `KOY01` — SKU ga kiradi |
| `category_id` FK | |
| `brand_id` FK (ixtiyoriy) | kim tikkan — o'z ishlab chiqarish uchun `NULL` (D18) |
| `notes` | |
| `is_active`, vaqt tamg'alari | faolsizlantiriladi, hech qachon o'chirilmaydi |

**`product_variants`** — sotiladigan har bir SKU ga bitta qator

| Ustun | Izoh |
|-------|------|
| `id`, `product_id` FK, `size_id` FK | |
| `color_id` FK → `colors` | birinchi rang, `NOT NULL` |
| `color2_id` FK → `colors` | ikkinchi rang, bir rangli kiyim uchun `NULL` (D17) |
| — | **`UNIQUE NULLS NOT DISTINCT (product_id, size_id, color_id, color2_id)`**. `NULLS NOT DISTINCT` (PostgreSQL 15+) bezak emas, yuk ko'taradi: oddiy `UNIQUE` da birinchi rangi bir xil va ikkinchisi `NULL` bo'lgan ikki qator ham muammosiz kiritiladi, chunki NULL lar hech qachon to'qnashmaydi — bu loyihaning PostgreSQL 18 ida tekshirilgan |
| `sku` | `products.code` + `sizes.name` + ranglarning slug qilingan nomlaridan avtomatik yaratiladi → `KOY01-M-QORA`, ikki rangli bo'lsa `KOY01-M-QORA-OQ`; tahrirlanadi, unique. `name` dan quriladi, hech qachon tarjimadan emas, shuning uchun tildan xoli va keyingi tarjima tahrirlariga bog'liq emas |
| `is_active`, vaqt tamg'alari | |

Bu yerda na narx, na qoldiq yashaydi. Ikkalasi ham o'z tarixiga ega alohida masalalar — 5.2 va 5.3 ga qarang.

### 5.2 Narxlar ro'yxati — `product_prices`

Faqat qo'shiladi. Narx hech qachon tahrirlanmaydi; tuzatish — yangi qator. Istalgan sanadagi amaldagi narx — `date` i yetib kelgan eng oxirgi qator.

| Ustun | Izoh |
|-------|------|
| `id` | |
| `variant_id` FK | `ON DELETE RESTRICT` — narx tarixi bor variantni o'chirib bo'lmaydi |
| `date` | shu narx qaysi kundan amal qiladi; **kelajakda bo'lishi mumkin** |
| `currency` | `UZS` \| `USD` |
| `price` | ★ **yagona hokim** — necha pulga sotamiz, muzlatilgan |
| `rate` | bir USD uchun UZS, qaror paytida `exchange_rates` dan ko'chirilgan. Hali hech qanday kurs kiritilmagan bo'lsa `NULL`: narx baribir kuchda, faqat uni boshqa valyutada o'qib bo'lmaydi |
| `cost` | narx qaror qilingan kunda ma'lum bo'lgan tannarx, `currency` da. **Majburiy** — narx bu marja haqidagi qaror, noma'lum tannarx ustidagi marja esa taxmin (egasining qarori 2026-08-26) |
| `markup_fixed` | kesh: `price − cost` |
| `markup_percent` | kesh: `(price / cost − 1) × 100`, 2 xonagacha yaxlitlangan |
| `note`, `created_by`, `created_at`, `updated_at` | `updated_at` **faqat** ustama keshlari qayta hisoblanganda siljiydi — `price` va `cost` muzlatilgan qarorlar. Ikki tamg'asi ajralib qolgan qatorning narxi emas, tavsifi qayta qurilgan |

**Ustun nomlari va Money naqshi.** §4.7 naqshni `{currency, amount, rate}` deb yozadi; bu jadval miqdorni `price` deb ataydi va u o'lchangan tannarxni `cost` sifatida qo'shadi (egasining qarori 2026-08-22). Naqsh *uchlik* haqida — bitta valyuta, bitta son, bitta muzlatilgan kurs — `amount` degan so'zning o'zi haqida emas, va pul olib yuradigan har bir jadval o'z sonini o'sha yerda nimani anglatishiga qarab ataydi. Ombor qatori shu sababdan `unit_cost` deydi.

```sql
INDEX (variant_id, date DESC, id DESC)
```

Kanonik o'qish — bu ifoda aynan bitta query builderda yashaydi:

```sql
SELECT DISTINCT ON (variant_id) *
FROM product_prices
WHERE date <= (now() AT TIME ZONE 'Asia/Tashkent')::date
ORDER BY variant_id, date DESC, id DESC;
```

O'tmishdagi sanani so'rash — o'sha so'rov, boshqa sana bilan. Butun tarix imkoniyati shundan iborat.

Tafsilotga o'xshab ko'rinadigan, lekin unday bo'lmagan uch narsa:

- **`id DESC` yuk ko'taradi.** Ikki qator bir xil `date` ni bo'lishishi mumkin — faqat-qo'shish sharoitida shu kunlik xato aynan shunday tuzatiladi. Tenglikni ajratuvchisiz `DISTINCT ON` ulardan ixtiyoriy birini qaytaradi (PostgreSQL 18 da tekshirildi: u *eskirog'ini* qaytardi). `UNIQUE (variant_id, date)` ataylab **qo'yilmagan**.
- **Server qaysi kun ekanini hech qachon hal qilmaydi** (egasining qarori 2026-08-25). `CURRENT_DATE` — UTC, `new Date()` — serverning soati; ikkalasi ham biznes yuritadigan kalendar emas, va bu farq yarim tundan keyingi soatlarda bir kun oldin rasmiylashtirilgan hujjatlar bo'lib ko'rinadi. Shuning uchun `date` **har bir yozishda va har bir "o'sha kundagi" o'qishda majburiy** — uni forma jo'natadi, chunki forma biznes haqiqatan foydalanadigan soatda ishlaydi. Qabul qilingan baho: soati noto'g'ri ish stantsiyasi hujjatni noto'g'ri kunga yozadi va buni server tomonida hech narsa ushlay olmaydi.
- **`rate` — ko'chirilgan son, FK emas.** Keyingi hafta `exchange_rates` qatorini tuzatish o'tgan haftada muzlatilgan narxlarni qayta baholamasligi kerak. Nusxa buni tuzilmaviy jihatdan imkonsiz qiladi — shu sababdan `exchange_rates` ning o'zi faqat-qo'shish bo'lishi shart emas.

**Ustama semantikasi.** Forma uchta jonli bog'langan maydonni ko'rsatadi — foiz, qat'iy, narx. Birortasiga yozsangiz qolgan ikkitasi qayta hisoblanadi. Qaror sifatida faqat `price` muzlatiladi; ustamaning ikki ustuni esa uning qayta hisoblanadigan *tavsifi*, ular narxlar ro'yxati har o'qishda qayta hisoblamasdan "30 % ustama = 26 500 so'm" deb ko'rsata olishi uchun saqlanadi. Ular `cost` + `price` dan qayta quriladi, shuning uchun D3 ning o'zgarmasligi ularga tegishli emas — formulani tuzatish tarixni tahrirlash emas, texnik xizmat qayta hisobi.

Foiz yaxlitlanadi, kesilmaydi (`30.2857…% → 30.29`), va u ataylab **qaytariladigan emas**: 2 xonalik foizdan `price` ni tiklash bir necha so'mni yo'qotadi. Quyi oqimdagi hamma narsa uchun yagona kirish — `price`.

**Endi ikkalasi ham majburiy, va biri ma'nosini o'zgartirdi.** `cost` bir paytlar ixtiyoriy edi, chunki variant 3-qadamda narxlanadi, qoldiq esa 4-qadamda keladi — lekin tannarxni bilmasdan qo'yilgan narx — hech kim himoya qila olmaydigan son, shuning uchun forma ikkalasini ham so'raydi. Kurs teskari yo'ldan ketdi: bor bo'lsa ko'chiriladi, bo'lmasa `NULL` qoladi, chunki kursning yo'qligi narxni dollarda o'qishni kechiktirishga sabab, narxning o'zini rad etishga emas.

### 5.3 Ombor — bitta fakt, ikkita hosila jadval

**`warehouse_product_documents`** — harakat tegishli bo'lgan qog'oz (D19). `id`, `number` (`ISS-2026-000123`, `document_counters` dan), `type` (`OPENING` | `ISSUE` | `REGRADE` | `STOCKTAKE` | `REVERSAL`), `date`, `client_ref` (unique), `note`, `reverses_document_id` (unique), `created_by`, `created_at`.

U mavjud, chunki uchta alohida ehtiyoj bitta narsani xohlaydi — "shu amal" uchun shaxsiyat: uni bekor qilish, ikki marta yuborishni rad etish va odam og'zaki ayta oladigan raqamga ega bo'lish. Uchta chetlab o'tish yo'li bitta jadvaldan qimmatroq turadi. U **faqat ombor uchun**: xarid yoki mijoz buyurtmasining o'z hayoti bor — qisman qabul qilingan, qisman jo'natilgan yoki umuman tovar qimirlamay bekor qilingan — shuning uchun ular o'z jadvallarini oladi va bu jadval ular paydo bo'lganda ularga ko'rsatadi (`source_type` / `source_id`).

**`warehouse_product_movements`** — ★ yagona fakt.

| Ustun | Izoh |
|-------|------|
| `id` | ledgerni tartiblaydi. Orqaga sanalgan hujjat baribir oxiriga tushadi — shuning uchun `date` bu yerga hech qachon ko'chirilmaydi (A5) |
| `document_id` FK | qachon, nega, kim va qaysi qog'oz — bir marta, hujjatda saqlanadi |
| `variant_id` FK | D9 — hech qachon `product_id` emas |
| `qty` | **ishorali**: javonga musbat, javondan manfiy. Yo'nalish ustuni bilan juftlash o'rniga ishorali, chunki bu qoldiqni oddiy `SUM(qty)` qiladi — aynan shu hosila jadvalni tashlab qayta qurish va uzoqlashish tekshiruvini bitta so'rov qilish imkonini beradi |

Beshta ustun, va har biri "nechta, nimadan, qayerda" savolining bir qismiga javob beradi. Oldingi qoralama bu yerda olib yurgan hamma narsa — `date`, `type`, `created_by`, `created_at`, `note` — hujjat ustunining nusxasi edi, `unit_cost` / `currency` / `rate` / `cost_source` esa tovar qabuli bosqichining ishi (qaror 15). Ular o'sha bosqich bilan birga qaytadi.

**`warehouse_product_balances`** — hosila. Har variantga bitta qator → `qty`, `updated_at`. `id` — surrogat kalit; noyoblikni `variant_id` olib yuradi, harakat qoldiqni yangilaganda `ON CONFLICT` aynan shunga moslashadi.

~~**`warehouse_product_costs`**~~ — **olib tashlandi** (qaror 15). Tannarx bitta joyda yashaydi, `product_prices.cost` da, u allaqachon sanalangan va faqat-qo'shish; ombor ikkinchi javobni saqlash o'rniga narxlar ro'yxatidan bir dona qancha turganini so'raydi. Qoldiq qiymati — `qty × amaldagi tannarx`, narxlar ro'yxati baholay olmaydigan variant esa nol emas, **baholanmagan** deb ko'rsatiladi.

Demak ledger faqat **donalarni** sanaydi: harakat — bu `document_id`, `variant_id`, `qty` va ikkita vaqt tamg'asi. Unda umuman pul yo'q — `unit_cost` / `currency` / `rate` uchligi tannarx jadvali bilan birga ketdi (§11 #16), chunki uni to'ldiradigan yagona narsa qabul hujjati edi, qabul esa — Faza 1. O'rtacha tortilgan tannarx tovar qabuli bosqichi bilan qaytadi.

```
   ┌─────────────────────┐                    ┌──────────────────┐
   │ movements           │  ─── SUM(qty) ───▶ │ balances         │
   │ IN · OUT · ADJUST   │                    │ tashlab qayta    │
   │ o'zgarmas           │                    │ qurish mumkin    │
   └─────────────────────┘                    └──────────────────┘
          FAKT                                      HOSILA
```

Daraja butunlay kechiktirilgan (§11 #17). Qaytganda **qator** bo'lib qaytadi, ustun bo'lib emas (D12): `2-SORT` qo'shish shunda `INSERT` bo'ladi, hosila qoldiqlarni `(variant_id, grade)` ga qayta kalitlash esa ma'lumot migratsiyasi emas, qayta qurish.

Ko'p omborlilik qamrovdan tashqarida, lekin u qoldirgan eshikni belgilab qo'yaylik: qoldiqlar kalitiga `warehouse_id` qo'shish — truncate va qayta qurish, ma'lumot migratsiyasi emas — chunki jadval hosila.

~~**`stocktakes`** / **`stocktake_lines`**~~ — **olib tashlandi** (egasining qarori 2026-08-23, §11 #18). Sanoq — seans emas: sanovchi javonda nima borligini aytadi, `POST /warehouse-movements/count` esa har bir farqni **yozish onidagi** qoldiqqa qarshi hisoblaydi, qulflarni oladigan o'sha tranzaksiya ichida, va faqat mos kelmagan qatorlardan iborat bitta `ADJUSTMENT` hujjatini yozadi. Mos kelgan qatorlar hech narsa yozmaydi.

---

## 6. Invariant

Tannarx hisobi omborni `warehouse_product_costs` bilan birga tark etdi (qaror 15). Ledger donalarni sanaydi; bir dona qancha turishi — so'ralayotgan sanada amalda bo'lgan `product_prices.cost`. O'rtacha tortilgan qiymat tovar qabuli bosqichi bilan qaytadi, chunki uning kirish ma'lumotlari o'sha yerdan keladi.

Bu bo'limda qolgani — bitta qoida, va jadvallar shunday shaklda bo'lishining sababi aynan shu. `warehouse_product_balances` har doim ledgerning noldan qayta o'ynatilishiga teng bo'lishi shart. Ular alohida jadvallar bo'lgani uchun buni **isbotlash mumkin**, umid qilish emas:

```sql
TRUNCATE warehouse_product_balances;
-- har bir harakatni id tartibida qayta o'ynating, keyin solishtiring
```

`test/warehouse.e2e-spec.ts` aynan shuni har bir sanoq va har bir sternodan keyin so'raydi. `drift()` mos kelmagan har bir qatorni **va imkonsiz bo'lgan har birini** ko'rsatadi — D14 CHECK cheklovlarini olib tashlagan, shuning uchun bu so'rov son umuman rost bo'lishi mumkinmi degan savolni beradigan yagona narsa — `rebuild()` esa hosila jadvalni tashlab, uni `SUM(qty)` dan qayta quradi.

Ikkalasi ham test yordamchisi, ishlab chiqarish kodi emas. CLI o'ramasi ortida `WarehouseRebuildService` bor edi; avval o'rama ketdi (egasining qarori 2026-08-23), keyin hech narsa yeta olmay qolgach servisning o'zi. Hech kim ishga tushira olmaydigan ta'mirlash vositasi — sug'urta emas, u qo'riqlagan invariant esa har bir test yurishida baribir tekshiriladi.

### 6.1 Nima nimani bekor qiladi

Ikki narsani, ikki darajada qaytarib olish mumkin, va ular bir xil donalarga birga tegmasligi shart. Butun xarita shu:

```
                  ┌─────────────────────────────────────┐
                  │  OPN-2026-000002        bitta hujjat│
                  │  ┌───────────────────────────────┐  │
                  │  │  movement  S  +1              │  │
                  │  │  movement  M  +1   qatorlari  │  │
                  │  │  movement  L  +1              │  │
                  │  └───────────────────────────────┘  │
                  └─────────────────────────────────────┘
                        │                           │
       reverses_document_id                 corrects_movement_id
       HUJJATDA                             HARAKATDA
                        │                           │
                        ▼                           ▼
        ┌───────────────────────────┐   ┌───────────────────────────┐
        │  REV-2026-000001          │   │  ADJ-2026-000001          │
        │  turi REVERSAL            │   │  turi ADJUSTMENT          │
        │  HAR BIR qatorni inkor    │   │  BITTA qatorni inkor      │
        │                           │   │  qolganlari kuchda        │
        └───────────────────────────┘   └───────────────────────────┘
             UQ_document_reverses            UQ_movement_corrects
             hujjatga bir marta              harakatga bir marta
```

Ikkala qo'riqchi ham **qisman unique indeks** (`WHERE ... IS NOT NULL`), chunki har bir oddiy qator bu ustunni null qoldiradi va oddiy unique indeks jadvalda ulardan faqat bittasiga ruxsat bergan bo'lardi. Haqiqiy qo'riqchi — indeks; `WarehouseProductService` dagi tekshiruvlar unga faqat boshqa hech kim yozmayotganda yetib boradi, va aynan shu cheklov buzilishini odam o'qiy oladigan jumlaga aylantiradi.

**Juftliklar o'zaro istisno**, va bu — hech bir jadvalning o'zi ifodalay olmaydigan qism:

| allaqachon bajarilgan | u holda bu rad etiladi | sababi |
|---|---|---|
| hujjat sternolangan | uning istalgan qatorini tuzatish | o'sha donalar allaqachon chiqib ketgan |
| bitta qator tuzatilgan | hujjatni to'liq sternolash | o'sha qator ikki marta chiqib ketardi |
| qator tuzatilgan | uni yana tuzatish | `UQ_movement_corrects` |
| hujjat sternolangan | uni yana sternolash | `UQ_document_reverses` |
| — | REVERSAL qatorini tuzatish | u allaqachon bekor qilish |
| — | ADJUSTMENT qatorini tuzatish | tuzatuvchining o'zi tuzatilmaydi |

Oxirgi ikkitasi arifmetika emas, siyosat (egasining qarori 2026-09-05): ikkalasini ham ishlaydigan qilish mumkin edi, lekin keyin "nima qachon bekor qilindi" savoliga o'qiladigan javob qolmasdi. Tuzatishni bekor qilish — teskari yo'nalishdagi yangi ADJUSTMENT, hech qachon tahrir emas (D3).

**Sanoq shu jadvalga uchinchi eshikdan kiradi.** `POST /warehouse-movements/count` ham ADJUSTMENT yozadi, lekin uning miqdorlari qulf ichida hisoblangan `sanalgan − joriy qoldiq`, va uning qatorlarida `corrects_movement_id` bo'lmaydi: sanoq **javonni** to'g'irlaydi, kimdir yozgan aniq qatorni emas.

---

## 7. Qoldiq birinchi marta qanday paydo bo'ladi

Ishlab chiqarish hali yo'q, xarid hujjatlari esa Faza 1 ga tegishli. Shuning uchun bu faza **boshlang'ich qoldiq** kiritishni beradi:

- variantni tanlang, javonda turgan miqdorni yozing
- bitta `OPENING` hujjati va har qatorga bitta musbat harakat yoziladi

Bu — "birinchi kuni xonada nima borligini sanadik" degan gapning halol shakli. Hujjat turi uni ajratib turadi: Faza 3 kelganda ishlab chiqarish shular yoniga o'z turini yozadi, shunda hisobot birinchi kuni taxmin qilingan bilan keyin hisoblangani orasidagi farqni ko'rsata oladi.

---

## 8. API endpointlari

```
GET    /product-categories            CRUD (admin)          ← yozilgan
GET    /brands                        CRUD (admin)          ← yozilgan
GET    /sizes                         CRUD (admin)          ← yozilgan
GET    /colors                        CRUD (admin)          ← yozilgan
GET    /exchange-rates                ro'yxat / sana bo'yicha
POST   /exchange-rates                qo'lda kiritish (CBU olish: ochiq savol)

GET    /products                      ro'yxat, kategoriya/brend/faollik bo'yicha filtr
POST   /products
PATCH  /products/:id
GET    /products/:id                  variantlari bilan
POST   /products/variants             mahsulot + variantlar + boshlang'ich narxlar, bitta tranzaksiya  ← yozilgan

GET    /product-variants              ro'yxat, mahsulot/o'lcham/rang/kam-qoldiq bo'yicha filtr
POST   /product-variants              bitta yoki ko'p: o'lchamlar × rang spetsifikatsiyalari, mavjudlari o'tkazib yuboriladi
PATCH  /product-variants/:id          sku, is_active
GET    /product-variants/:id          bitta variant, mahsulot, o'lcham va ranglari bilan

GET    /product-prices                har bir faol variant + amaldagi narx  ← yozilgan
POST   /product-prices                yangi narx qatori (narx faqat shunday o'zgaradi)  ← yozilgan
GET    /product-prices/variant/:id    bitta variantning to'liq tarixi  ← yozilgan

GET    /warehouse-balances                 nima qolgan, variant bo'yicha; ?inStock= bo'sh javonlarni yashiradi  ← yozilgan
GET    /warehouse-balances/:variantId      bitta variant                                ← yozilgan

GET    /warehouse-movements                tarix, ?variantId= &limit= &offset=          ← yozilgan
POST   /warehouse-movements/opening        boshlang'ich qoldiq (ko'p qatorli)           ← yozilgan
POST   /warehouse-movements/issue          chiqim (ko'p qatorli)                        ← yozilgan
POST   /warehouse-movements/count          sanalgan miqdorlar kiradi, farqlar chiqadi   ← yozilgan
POST   /warehouse-movements/reversal       hujjatning aniq inkori                       ← yozilgan
POST   /warehouse-movements/adjustment     bitta qator qaytariladi, hujjat kuchda qoladi ← yozilgan
```

Ikkita resurs, chunki ikki narsaga qaraladi: **qoldiqlar** o'qiladi (asosiy ekran), **harakatlar** yoziladi (va tarix uchun ichiga kiriladi). Qoldiq hech qachon to'g'ridan-to'g'ri yozilmaydi — u ledgerga yozilganning `SUM(qty)` i, shuning uchun `POST /warehouse-balances` yo hosila jadvalni desinxronlashtirardi, yo nima qilishi haqida yolg'on gapirardi.

Qoldiq shu yerda yashaydi, dastlab chizilganidek `GET /product-variants/:id` da emas: katalog ombor borligini bilmasligi kerak, ekran esa ikki chaqiruvni o'zi birlashtiradi.

Harakatlar uchun na yangilash, na o'chirish endpointi bor (D3), narxlar uchun ham yo'q (D13) — narx qo'shish orqali o'zgaradi. Ikkala yo'qlik ham shunchaki amalga oshirilmagan emas, testlar bilan tasdiqlangan.

**Kim narx qo'ya oladi.** O'qish keng — admin, superadmin, direktor, sotuvchi, omborchi, ustaxona menejeri — chunki kiyimga narx aytadigan har kimga bu son kerak. Yozish tor: admin, superadmin, direktor. *(egasining qarori 2026-08-21)*

`GET /product-prices` **har bir faol variantni** qaytaradi, narxsizlari `null` bilan, shuning uchun "qaysi kiyimlarning hali narxi yo'q?" degan savol ikkinchi so'rovsiz javob topadi. `?date=` butun ro'yxatni istalgan o'tmish yoki kelajak kuniga ko'chiradi; `?productId=` uni toraytiradi.

---

## 9. Frontend ekranlari (`apps/admin`)

1. **Mahsulotlar ro'yxati** — jadval: nom, kod, kategoriya, brend, variantlar soni, faollik. `ResponsiveTable` ishlatadi.
2. **Mahsulot yaratish** (`/products/create`) — nom, kod, kategoriya, brend, har tildagi ko'rinadigan nomlar, izoh **va** variant guruhlari, bitta formada, bitta tranzaksion so'rov bo'lib ketadi (§11 #21). Variantlar hech qachon alohida oqim orqali bittalab yaratilmaydi: bitta variant — bu bitta rang va bitta o'lchamdan iborat guruh. *2026-09-06 da to'ldirildi: bu yerdagi tekis o'lcham × rang matritsasi olib tashlandi — har guruh o'z o'lchamlarini olib yuradi, ya'ni «oq rangda S–XL, ko'kda esa faqat M–L» ni ifodalash mumkin.*
3. **Mahsulotni ko'rish va tahrirlash — ikki alohida manzil** (egasining qarori 2026-09-06). `/products/:id` kiyimni bayon qiladi va variantlarini ko'rsatadi, yozadigan joyi yo'q; `/products/:id/edit` da forma va bitta variant repeateri turadi — kiyimda allaqachon bor guruhlar ham, qo'shilayotgan guruh ham bitta raqamlangan ro'yxatning bandlari; yaratilganlari shunday belgilanadi va tanlash uchun hech nima taklif qilmaydi, chunki variantning rangi va o'lchami — uning o'zligi (D3). Ilgari yozuvni ochish uning formasini ochardi, ya'ni qarash va o'zgartirish bitta harakat edi — katalogda esa ortga qaytarish yo'q. **Variantlarni keyin qo'shish** tahrirlash sahifasida: o'sha guruh muharriri, mavjud kombinatsiyalar o'tkazib yuboriladi.
4. **Narxlar ro'yxati** — variantlar jadvali joriy narx bilan; qator uch maydonli ustama muharririni ochadi (foiz · qat'iy · narx, jonli bog'langan). UZS/USD almashtirgichi. Ham **ustama**, ham **marja** ko'rsatiladi, har biri belgilangan holda, chunki bu ikkisi muntazam chalkashtiriladi (100 000 ga 30 % ustama — bu 23 % marja).
5. **Narx tarixi** — bitta variantning vaqt bo'yicha qatorlari, har birining yonida tannarx asosi bilan, shunda marjaning yemirilishi ko'rinadi.
6. **Variant kartochkasi** — joriy qoldiq va ledger tarixi (sahifalangan), `/warehouse-balances/:variantId` va `/warehouse-movements?variantId=` dan birlashtiriladi.
7. **Boshlang'ich qoldiq** — ko'p qatorli forma: variant, miqdor. `date` sukut bo'yicha bugun va formaning bir qismi (D19).
8. **Chiqim (OUT)** — ko'p qatorli, mavjud qoldiqni satr ichida ko'rsatadi.
9. **Sanoq** — bitta forma: har bir variant joriy qoldig'i va sanalgan miqdor uchun katakcha bilan. Yuborish faqat farqlarni yozadi. Sehrgar yo'q, qoralama holat yo'q (§11 #18).
10. **Ma'lumotnoma CRUD** — kategoriyalar, brendlar, o'lchamlar, ranglar, valyuta kurslari.
11. **Ombor boshqaruv paneli** — jami donalar, qoldiq qiymati, kam qolganlar ro'yxati, so'nggi harakatlar. *Qurilgan.* §11 #9 dagi chegara kerak bo'lmadi: blok qandaydir sondan pastdagi hamma narsa o'rniga **eng yupqa javonlarni tartib bilan** ko'rsatadi, bu esa "nima tugayapti" savoliga avval chiziq tanlamasdan javob beradi. Qoldiq qiymati §11 #15 ga amal qiladi — `qty × amaldagi tannarx`, USD tannarx o'sha kuni muzlatilgan kurs orqali — va plitka qisqa jamini butun jamidek o'qishga qo'ymasdan, nechta variant baholanmaganini aytadi.

O'n bitta ekran ham qurilgan (1-ekran variantlar sonini ham olib yuradi, 4-ekran esa ustama va marjani yonma-yon, belgilangan holda ko'rsatadi). Uch narsa hamon **ochiq**, va ularning hech birini keyingi kod yozuvchi hal qilmasligi kerak:

- **9-ekran §11 #14 ga zid.** Bu ro'yxat sanoq formasidan har bir variantning joriy qoldig'ini ko'rsatishni so'raydi; #14 esa kutilgan sonni ko'ra oladigan sanovchi sanash o'rniga uni tasdiqlaydi deb qarshi chiqadi. Qurilgan forma uni yashiradi. Ikkalasidan biri yon berishi kerak — *egasining qarori kutilmoqda*.
- **6-ekran (variant kartochkasi) yarim qurilgan.** Qoldiqlar ro'yxati `/warehouse-movements?variantId=` ga o'tkazadi, lekin bitta variantning qoldig'ini ko'rsatadigan kartochka yo'q. `/warehouse-balances/:variantId` endi bo'sh turmaydi: 2026-09-14 dan beri chiqim formasi har bir qatorning javondagi miqdorini shundan o'qiydi — avval ishlatilgan qoldiqlar ro'yxatining bitta sahifasi 200 qatorni sig'dirardi va undan keyingi variant bo'sh javon bo'lib ko'rinardi. Shuning uchun endpointni iste'foga chiqarish varianti yo'q; kartochka hali qurilmagan.
- **Narxlar ro'yxati har bir faol variantni bitta so'rovda o'qiydi** va brauzerda qidiradi. Bugun to'g'ri; bir necha yuz variantdan keyin unga ombor endpointlarida allaqachon bor `limit`/`offset` kerak bo'ladi.

---

## 10. Qabul mezonlari (Definition of Done)

- [x] Variantning SKU si mahsulot + o'lcham + rangdan yaratiladi, unique va tahrirlanadigan bo'lib qoladi.
- [x] 4 o'lcham × 3 rangli mahsulot yaratish bitta amalda 12 variant hosil qiladi, mavjudlarini o'tkazib yuboradi; generator xato bo'lsa ham `UNIQUE` cheklovi dublikatni imkonsiz qiladi.
- [x] USD da kiritilgan narx o'sha sanadagi kursni muzlatadi; o'sha `exchange_rates` qatorini keyin tuzatish uni **o'zgartirmaydi**.
- [x] Tannarxsiz narx qo'yib bo'lmaydi; kursi yo'q kunda qo'yilgan narx qabul qilinadi va `rate = NULL` saqlanadi.
- [x] Kelajakdagi sana bilan qo'yilgan narx o'sha sana kelmaguncha "joriy narx" uchun ko'rinmaydi — UTC da emas, Asia/Tashkent da tekshiriladi.
- [x] Bir sanadagi ikki narx keyinroq kiritilgan qatorga yechiladi.
- [x] Narxlar ro'yxatini o'tmishdagi sana "holatiga" so'rash o'sha paytda amalda bo'lganini qaytaradi.
- [x] API orqali narxni tahrirlash imkonsiz; tarix eski va yangi qatorning ikkalasini ham ko'rsatadi.
- [ ] ~~O'rtacha tortilgan qiymat qo'lda hisoblanganiga mos keladi~~ — **tannarx jadvali bilan kechiktirildi** (qaror 15); tovar qabuli bosqichi bilan qaytadi.
- [x] Variantning joriy qoldig'idan katta chiqim rad etiladi; qoldiq hech qachon manfiy bo'lmaydi.
- [ ] ~~Qoldiq A va BRAK uchun alohida yuritiladi~~ — **darajalar bilan kechiktirildi** (§11 #17).
- [ ] ~~Kiritilgan tannarxni olib yurgan har bir qator `cost_source` ni olib yuradi~~ — **harakatlardagi pul ustunlari bilan birga olib tashlandi** (§11 #16); harakat donalarni yozadi, narxlar ro'yxati esa ular qancha turganini.
- [x] Sanoq har variant uchun `sanalgan − joriy qoldiq` ga teng ADJUSTMENT yozadi, server tomonida qulf ichida hisoblanadi. Qo'lda yozilgan farq yoki bir necha soat avval o'qilgan qoldiqqa nisbatan o'lchangani oradagi harakatlarni jimgina bekor qilardi.
- [x] `warehouse_product_balances` ledgerning noldan qayta o'ynatilishiga teng — ularni truncate qilib qayta qurish bilan tekshiriladi.
- [x] Rollar matritsasi ta'minlangan: omborchi to'liq huquqli; ustaxona menejeri faqat o'qiy oladi (yozishda 403); ishchi/sotuvchi yozishda 403.

---

## 11. Ochiq savollar (Faza 2)

| # | Savol | Qachon hal qilinadi |
|---|-------|---------------------|
| 1 | CBU API tafsilotlari (endpoint, autentifikatsiya, yetib bo'lmaganda zaxira yo'l) — Faza 1 bilan umumiy. Real zaxira yo'l — "bizdagi eng oxirgi kursni muzlatish" | implementatsiya |
| 2 | BRAK ga o'z sotuv narxi kerakmi yoki u doim har savdoda kelishiladimi? Keyinroq `product_prices` ga `grade` qo'shish arzon — jadval faqat-qo'shish, shuning uchun eski qatorlar shunchaki ustundan oldin turadi | birinchi haqiqiy foydalanishdan keyin |
| 3 | Boshlang'ich qoldiqni tuzatish siyosati — sterno hujjati yoki faqat-admin bekor qilishi | implementatsiya (sukut bo'yicha: sterno) |
| 4 | Faza 3 kelganda qo'lda kiritilgan tannarxlar ishlab chiqarishdan qayta hisoblanadimi yoki tarixiy taxmin bo'lib qoladimi? | Faza 3 dizayni (sukut bo'yicha: qoladi) |
| 5 | Uchinchi ustama turi, `MARGIN` — tannarxdan emas, *narxdan* foiz, buxgalter uchun "rentabellik" shu ma'noni bildiradi. `cost / (1 − v/100)` | egasi maqsadni "tannarxga 30 % qo'sh" emas, "narxning 30 % ini saqla" deb ifodalaganda |
| 6 | Narxni yaxlitlash qadami — 113 750 avtomatik 114 000 ga surilsinmi yoki odam yozgan `price` doim yakuniymi? Hozir: doim yakuniy | narx formasi haqiqiy kiyimlarda ishlatilgandan keyin |
| 7 | Faza 6 do'koni uchun `products` ga tarjima qilinadigan `description` kerakmi? Kerak bo'lsa, `translations` `{"ru":"…"}` dan `{"ru":{"name":"…","description":"…"}}` ga qayta shakllanadi — bir necha o'nlab qator ustidagi ma'lumot migratsiyasi, `ALTER TABLE` yo'q | Faza 6 dizayni |
| 8 | Ommaviy qayta narxlash ("mato qimmatlashdi, hammasini ko'tar") — variant yoki kategoriya bo'yicha *joriy* ustama siyosati kerak, chunki qatorga muzlatilgan ustama — o'tmishdagi tavsif, hozirgi niyat emas | so'ralganda va Faza 3 haqiqiy tannarx bergandan keyin |
| 9 | **Kam qoldiq chegarasi.** `min_stock` `product_variants` dan olib tashlandi (egasining qarori 2026-08-20: kerak emas). ~~Shu sababli boshqaruv panelidagi kam qoldiq ro'yxatida solishtirish uchun chegara yo'q~~ — **endi to'sqinlik qilmaydi**: 2026-08-30 da qurilgan panel chiziqdan pastdagi hamma narsa o'rniga eng yupqa javonlarni tartib bilan ko'rsatadi, ya'ni chegara tanlash shart emas. U faqat kimdir qarash emas, *ogohlantirilishni* xohlasa qaytadi | ogohlantirish kerak bo'lganda, undan oldin emas |
| 10 | **Media saqlash.** `brands.logo` — loyihadagi birinchi fayl havolasi va uning ortida hali yuklash endpointi yo'q. Hal qilingan: bitta `StorageModule` interfeysi ortida **S3 ga mos obyekt saqlash**, shunda implementatsiyani chaqiruvchilarga tegmasdan almashtirish mumkin. Hal qilinmagan: **MinIO yoki RustFS** — mahsulot rasmlari (Faza 6) ham shu eshikdan kiradi | egasining qarori 2026-08-21: **Faza 2 oxirida** qayta ko'riladi, bu o'z mavzusi |
| 11 | **Davrni yopish** — egasi allaqachon hisobot bergan oyga ADJUSTMENT yozilishi mumkinmi? Buni o'tkazib yuborgan har bir ERP uni keyin qulf sanasi sifatida qayta qurdi | birinchi oy oxirida |
| 12 | Faza 5 buyurtmalari uchun **zaxiralash** (qoldiq yonida `reserved_qty`). Chindan kechiktiriladigan: *hosila* jadvalga ustun qo'shish — qayta qurish, ma'lumot migratsiyasi emas | Faza 5 dizayni |
| 13 | **Partiya / lot kuzatuvi.** Qayta quriladigan jadvallar qutqara olmaydigan yagona narsa — lot shaxsiyati yozish paytida o'zgarmas harakatda turishi kerak va keyin uni tiklab bo'lmaydi. Bugun bitta nullable ustun; butun tarix keyin | birinchi mato kuzatuvi savolidan oldin |
| 14 | Inventarizatsiya uchun **ko'r sanoq va farq oshsa qayta sanash** — `system_qty` ni ko'ra oladigan sanovchilar sanash o'rniga uni tasdiqlashga moyil | birinchi haqiqiy inventarizatsiyadan keyin |
| 15 | **`warehouse_product_costs` olib tashlandi** (egasining qarori 2026-08-23). Tannarx hisobi tovar qabuli bosqichiga tegishli, bu faza unga yetmaydi; hozir ombor mahsulotlar va narxlar bilan birga shakllanmoqda, tannarx esa aynan bitta joyda yashashi kerak. O'sha joy — **`product_prices.cost`** — allaqachon sanalangan, allaqachon faqat-qo'shish, shuning uchun "istalgan kundagi amaldagi tannarx" narxlar ro'yxati ishlatadigan o'sha "shu holatga" o'qishning o'zi. Qoldiq qiymati — `qty × amaldagi tannarx`. Panelda ikki narsani kutish kerak: narx qatorida `cost = NULL` bo'lgan variant ("tannarx noma'lum", qoldiq paydo bo'lishidan oldingi odatiy holat) hech narsa qo'shmaydi, qoldig'i bor lekin narx qatori umuman yo'q variant esa baholanmaydi — shuning uchun narxlar tannarx olib yurmaguncha jami past ko'rinadi | tovar qabuli bosqichi o'lchangan tannarxni qaytaradi |
| 16 | **`warehouse_product_movements` qaysi pul ustunlarini saqlaydi.** To'g'ridan-to'g'ri 15 dan kelib chiqadi: `value_uzs`, `value_usd` va `cost_source` faqat hozirgina olib tashlangan o'rtachani oziqlantirish uchun bor edi, `unit_cost` / `currency` / `rate` esa qabul hujjati ustida hech narsa hisoblamasdan nima to'langanini yozib qo'yishi kerak bo'lsagina saqlashga arziydi. Egasi qaror qilishdan oldin jadvalni ko'rib chiqmoqda | egasining ko'rigi, keyin 15 bilan birga bitta o'tish |
| 17 | **Sifat darajasi kechiktirildi** (egasining qarori 2026-08-23). `warehouse_product_movements`, `warehouse_product_balances` va `stocktake_lines` `grade` ustunini yo'qotadi, `POST /warehouse-product/regrade` ham u bilan ketadi — uning yagona ishi donalarni darajalar orasida ko'chirish edi. Qabul qilingan oqibat: nuqsonli va sotiladigan qoldiq bitta son, shuning uchun darajalar qaytmaguncha "bulardan nechtasi BRAK" savoliga javob yo'q. Qaytarish arzon: `balances` hosila, shuning uchun uni `(variant_id, grade)` ga qayta kalitlash ma'lumot migratsiyasi emas, qayta qurish (D12) — lekin oradagi har bir harakatda tiklanadigan daraja bo'lmaydi | ustaxonaga BRAK ni ajratish kerak bo'lganda |
| 18 | **Inventarizatsiya seansi olib tashlandi** (egasining qarori 2026-08-23, uch modelli kengashdan keyin). Sanoqqa qoralama kerak emas: `stocktakes` faqat-qo'shish moduldagi yagona o'zgaruvchan jadval edi, uning ko'rib chiqish bosqichida bitta ishtirokchi bor edi — sanovchi, u ayni paytda ma'lumot kirituvchi ham — va uning `system_qty` suratidan hech qanday hisobda foydalanilmagan. `POST /warehouse-movements/count` bilan almashtirildi. Chindan yo'qotilgan ikki narsa bor va ikkalasi ham hozircha ahamiyatsiz: **barqaror qisman jarayon** (kunlarga yoki qurilmalarga cho'zilgan sanoq endi yuborilgunicha qog'ozda yashaydi) va **qamrov** (mos kelgan qator hech qanday harakat yozmaydi, shuning uchun "buni sanadik va to'g'ri edi" bilan "buni hech kim ko'rmagan" farq qilmaydi). Qamrovni keyin hujjatdagi bitta `jsonb` ustun bilan tiklash mumkin — jadval kerak emas. | uni qaytaradi: omborda ikkinchi odam, chindan kunlarga cho'zilgan sanoq yoki buxgalterning сличительная ведомость so'rashi |
| 19 | **`date` ni doim chaqiruvchi beradi** (egasining qarori 2026-08-25). Na yozishlarda, na narxlar ro'yxatining "shu holatga" o'qishida server tomonida sukut yo'q. Serverning o'z kalendari yo'q: `CURRENT_DATE` — UTC, `new Date()` — konteynerning soati, `BUSINESS_TZ` konstantasi esa biznes ko'chmaguncha to'g'ri — Turkiya vaqti bilan 23:00 da yozilgan narx konstanta hamon Toshkent deb turganda ertangi sanaga tushib qolardi. Kunni forma biladi; server uni oladi | qachonlardir noto'g'ri soatli ish stantsiyasi hujjatni noto'g'ri kunga yozsa |
| 20 | **`locales.test.ts` kalit tengligidan tashqari *qamrovni* ham nazorat qilsinmi?** Test har bir kalit uchala tilda borligini va bir xil qiymatlarni o'rniga qo'yishini isbotlaydi — lekin matni uni ishlatadigan joylarga to'g'ri kelmaydigan kalitni ko'ra olmaydi. O'sha bo'shliq ishga tushdi: `drawer.create` ingliz tilida `"Add user"` deb turardi, uni esa foydalanuvchiga aloqasi yo'q beshta oyna ishlatardi (2026-09-02 da topilib tuzatildi, o'shanda bo'lim `form.*` / `account.*` / `users.drawer.*` ga bo'lindi). Arzon qo'riqchi: umumiy bo'limdagi hech bir satr modul nomini aytmasin — `form.*` ichida `user`, `product`, `colour`, `price` bo'lmasin. Ochiq, chunki qoida evristik: buni ushlagan bo'lardi, lekin o'sha so'zlardan biri tasodifan uchraydigan qonuniy umumiy satrga ham ishlaydi | keyingi safar umumiy yorliq modulga xos bo'lib chiqqanda |
| 21 | **Yangi mahsulot formasi bitta tranzaksion endpoint orqali yozadi** (egasining qarori 2026-09-02, tavsiyaga qarshi). `POST /products/variants` kiyimni, uning variant guruhlarini va boshlang'ich narxlarini bitta tanada oladi va bitta tranzaksiyada yozadi; validatsiya — nom va kod bo'shligi, kategoriya, brend, o'lchamlar va ranglarning mavjudligi, har bir narx guruhlar quradigan variantni nomlashi — tranzaksiya ochilishidan *oldin* ishlaydi. Bir marta aytilgan va qabul qilingan oqibat: rad etilgan narx aks holda yaxshi bo'lgan variantlarni ham uloqtiradi, uchta alohida endpoint esa ularni saqlab qolardi. Uchala endpoint qoladi: bu — formaning eshigi, ularning o'rnini bosuvchi emas, va u ularning validatsiya, SKU va ustama kodini nusxalash o'rniga qayta ishlatadi. Unda **yo'q** ikki narsa: idempotentlik kaliti (vaqti tugagan lekin muvaffaqiyatli chaqiruvdan keyingi qayta urinish unique nom bo'yicha 409 qaytaradi — xavfsiz, lekin muvaffaqiyatsizlikdek o'qiladi) va davom ettirish yo'li — forma boshidan boshlanadi  **2026-09-06 da to'ldirildi:** endi bu yagona yo'l. `/products/create` xuddi shu formani va shu so'rovni ishlatadi, ya'ni `POST /products` faqat seed va testlarda qoladi; o'sha sahifadagi tekis o'lcham × rang matritsasi olib tashlandi — ilovada bitta variant muharriri, hamma joyda guruhlar. Qabul qilingan oqibat: `groups` da `min(1)`, ya'ni kiyimni umuman variantsiz yozib bo'lmaydi; uni yaratadigan ikkala ekran ham kamida bittasi paydo bo'lmaguncha yubormaydi. | sekin ulanish qachondir soxta 409 bersa, yechim — `clientRef` |
| 22 | **Bitta qatorni hujjatni bekor qilmasdan qaytarib olish mumkin** (egasining qarori 2026-09-05). `POST /warehouse-movements/adjustment` harakatni nomlaydi, hech qachon miqdorni emas — server o'sha qator ushlab turgan narsani aniq inkor qiladi, shuning uchun xato yozuv tuzatishni boshqa narsaga aylantira olmaydi. U REVERSAL emas, ADJUSTMENT yozadi: kvitansiya baribir bo'lgan. Ikkalasi **o'zaro istisno** — qatori tuzatilgan hujjatni to'liq sternolab bo'lmaydi, sternolangan hujjatning qatorlarini esa tuzatib bo'lmaydi, chunki har ikkala juftlik ham bir xil donalarni ikki marta ayirardi. `UQ_movement_corrects` bilan qo'riqlanadi — `UQ_document_reverses` ni aks ettiruvchi qisman unique indeks. Tuzatuvchining o'zi na tuzatiladi, na sternolanadi, shuning uchun nima qachon bekor qilingani haqidagi hikoya o'qiladigan bo'lib qoladi. **Harakatlar ekranida faqat qator tuzatish qoldi** (egasining qarori 2026-09-05, ikkalasi bir-biridan bir piksel narida turgani va noto'g'ri bosish aynan buzuvchisiga tushgani uchun): butun hujjatni sternolash hamon endpoint sifatida, qo'riqchilari va testlari bilan turadi, lekin UI'dan unga yo'l yo'q, butun kvitansiya esa har bir qatorini tuzatish orqali bekor qilinadi | tuzatishni bekor qilish kerak bo'lsa — bu teskari yo'nalishdagi yangi ADJUSTMENT, tahrir emas |
| 23 | **Ikki narsa bitta API nusxasiga tayanadi**, va bugun ikkalasi ham to'g'ri, chunki `docker-compose.yml` bitta nusxa ishga tushiradi. `ThrottlerModule.forRoot()` sanoqlarini jarayon xotirasida saqlaydi, shuning uchun ikkinchi nusxa parol tanlashga ikki barobar urinish berardi — har bir konteyner beshgacha o'zi sanaydi. `ScheduleModule.forRoot()` cronlarni jarayon ichida yuritadi, shuning uchun har bir vazifa nusxaga bir martadan ishlardi; valyuta kursini olib keluvchi bir xil qatorni ikki marta yozardi. Redis ikkalasini ham yechadi — umumiy throttler saqlagichi va cron ishlashdan oldin oladigan qulf — lekin uni hozir qo'shish hech narsa bermaydi, evaziga bitta konteyner, bitta ishlamay qolish holati va bitta kuzatiladigan narsa turadi. Redis bu yerda **nima uchun kerak emasligini** ham belgilab qo'yaylik: sessiyalar ataylab `refresh_tokens` da yashaydi (ular qayta ishga tushirishdan omon qolishi va bekor qilinishi kerak), qoldiqlar oldidagi o'qish keshi esa hech kim isbotlay olmaydigan hosila ma'lumot bo'lardi — §6 aynan shuning oldini olish uchun bor | ikkinchi API nusxasi joylashtirilgan kuni — undan oldin emas |
| 24 | **Tiplangan konfiguratsiya qatlami — Laravel'ning `config/` papkasi analogi** (egasining qarori 2026-09-06: 2-faza tugagach, 3-faza boshlanishidan oldin). `ConfigModule.forRoot({ isGlobal: true })` ulangan, lekin sxemasi yo'q: `.env` kerak joyda satr kalit bo'yicha o'qiladi va uni hech narsa tekshirmaydi — `APP_TIMEZONE` 0-fazadan beri `.env` da turibdi va **hech qayerda** o'qilmaydi. Quriladigan shakl: `src/config/{app,database,auth}.config.ts`, ishga tushishda zod bilan tekshiriladigan — o'zgaruvchi yo'q yoki noto'g'ri bo'lsa server ko'tarilmaydi, ish vaqtidagi `undefined` sifatida chiqmaydi. U yerga **ko'chmaydigan** narsa: tillar to'plami. `LOCALES` va `DEFAULT_LOCALE` brauzerga `@contract` orqali kiradi, ya'ni env'dan keladigan qiymat ikki tomonni kelisha olmaydigan qilib qo'yadi — bu alias aynan shu ajralishning oldini olish uchun bor. **2026-09-18 da qurildi.** `config/env.schema.ts` da bitta Zod sxemasi turadi va u `process.env` ni o'qiydigan yagona fayl; `app` va `auth` — `registerAs` bo'laklari, modullarga `ConfigType<...>` bo'lib kiradi; `app.module.ts` dagi TypeORM ulanishi esa NestJS hujjatidagi shaklda qoldirildi (egasining qarori 2026-09-18) — u yerda bu rost, chunki `ConfigService` `process.env` ga yetmasdan tekshirilgan muhitdan javob beradi, ya'ni `config.get<number>('DB_PORT')` haqiqiy son qaytaradi; bu qatlam paydo bo'lgunga qadar esa satr qaytarardi. `database.config.ts` — TypeORM CLI uchun oddiy `databaseOptions()`, `localhost` va compose xizmat nomi orasidagi tanlov ham o'sha yerda. Shu bilan qabul qilingan qarorlar: `APP_TIMEZONE` qoladi va endi tozalash cron'iga beriladi — u yerda `'Asia/Tashkent'` dekorator ichiga qattiq yozilgan edi; `DB_CONNECTION` qoladi va endi TypeORM'ning `type` iga `z.literal('postgres')` bo'lib boradi, ya'ni boshqa drayver so'rov o'rtasida emas, ishga tushishda yiqiladi; sirlar faqat mavjudligi uchun tekshiriladi, qattiqligi uchun emas — qisqa yoki `change-me` qolgan sir bilan ham server ko'tariladi. Faqat compose ishlatadigan o'zgaruvchilar (`PGADMIN_*`, `NGINX_PORT`, `ADMIN_PORT`, `API_PORT`) ataylab sxemadan tashqarida: API ularni o'qimaydi, majburiy qilsak, pgAdmin ishlatmaydigan deploy to'xtab qolardi | **bajarildi** |

---

## 12. Qurish tartibi

Har bir qadam o'zicha foydalanishga yaroqli; ledger qadami — xato qilish qimmat turadigani.

1. **Ma'lumotnoma ma'lumotlari** — kategoriyalar, o'lchamlar, ranglar, **brendlar** + valyuta kurslari *(bajarildi — migratsiya qilingan, urug'langan, testlangan; ekranlar `/categories`, `/brands`, `/sizes`, `/colors`, `/exchange-rates`)*
2. **Katalog** — `products`, `product_variants`, SKU yaratish, matritsa bo'yicha ommaviy yaratish, **shtrix-kodlar** *(bajarildi — `/products` va `/products/:id`, o'lcham × rang matritsasi o'sha ekranda)*
3. **Narxlar ro'yxati** — `product_prices`, "shu holatga" o'qishlar, tarix ko'rinishi *(bajarildi — `/prices`, ustama kalkulyatori va variant bo'yicha tarix bilan)*
4. **Ledger + boshlang'ich qoldiq** — `warehouse_product_movements` + hujjatlar + `warehouse_product_balances`, invariant tekshiruvi *(bajarildi — `1787491089000-CreateDocumentCountersTable` + `1787491089215-CreateWarehouseProductTables`; ekranlar `/warehouse` va `/warehouse/opening`)*
5. **Chiqim (OUT)** — manfiy qoldiq qo'riqchisi, parallellikda isbotlangan *(bajarildi — `/warehouse/issue`, u API rad etishidan oldin qoldiqqa qarab ogohlantiradi)*
6. **Sanoq** — sanalgan miqdorlar kiradi, farqlar chiqadi, bitta ADJUSTMENT *(bajarildi — `/warehouse/count`; seanssiz, §11 #18)*
7. **Boshqaruv paneli** — sonlar, qiymat, kam qoldiq, so'nggi harakatlar *(bajarildi — bosh sahifa `/warehouse-balances` ni `/product-prices` bilan birlashtiradi; hamon xulosa endpointi yo'q, u egasining 2026-08-24 dagi qarori bilan erta deb olib tashlangan va kerak ham bo'lmadi)*

1–3 qadamlar narxlar ro'yxatini ishlatishga yaroqli qiladi — bu egasining aytgan ustuvorligi. 4-qadam — dizayn to'g'ri bo'lishi shart bo'lgan joy.

Yettala qadamning ham endi backendi ham, §9 dagi `apps/admin` ekranlari ham bor, 2026-08-27–30 da qurilgan. **Faza 2 funksional jihatdan tugallangan.**

**Admin API ning o'z fayllari bilan tekshiradi.** `apps/admin/vite.config.mts` `@contract` ni shu reponing `src/` iga bog'laydi, shuning uchun brauzer nusxani emas, server ta'minlaydigan narsani import qiladi: har bir `*-fields.schema.ts`, shuningdek `displayName`, `computeMarkup`, `round2` va `DocumentType`. Serverda kengaytirilgan cheklov keyingi yuklashda formada ham kengayadi, narx ekrani ko'rsatgan ustama esa — API saqlaydigan son. Faqat *maydon* qoidalari bo'lishiladi — obyekt sxemalari emas, chunki forma `''` olib yuradi, sim esa `null`. `apps/admin/src/shared/contract.test.ts` alias buzilsa yiqiladi.
