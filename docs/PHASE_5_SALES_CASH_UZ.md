# Faza 5 — Sotuv va Kassa

> **Holat:** Loyiha — ko'rib chiqish uchun
> **Oxirgi yangilanish:** 2026-09-19
> **Stek:** NestJS 11 · PostgreSQL 18 · TypeORM · Zod (`nestjs-zod`) · React 19 admin (`apps/admin`)
> **Aloqador:** `../BUSINESS_PLAN_UZ.md` (§4.6–4.8, §6, §12 #1), `./PHASE_2_FINISHED_GOODS_UZ.md` (daftar namunasi, Money namunasi), `./PHASE_0_FOUNDATION_UZ.md` (§6 ruxsat matritsasi)
> **Eslatma:** Inglizcha hujjat asosiy; bu fayl uning tarjimasi (`PHASE_5_SALES_CASH.md`).

---

## 1. Maqsad

Ombordagi kiyimni sotish, uning pulini olish va istalgan daqiqada qaysi hisobda
qancha pul borligini, u qayerdan kelganini bilish.

Bugun sexda ikki narsa ko'rinmaydi: **tushum** va **kassa**. Sotuv hozir
ombordan oddiy `ISSUE` bo'lib chiqib ketadi — kiyim javondan ketadi, lekin kim
sotib olgani, qanchaga va pul qaysi cho'ntakka tushgani hech qayerda yozilmaydi.
Bu faza ikkala bo'shliqni Faza 2 ombor uchun ishlatgan tartib bilan yopadi:
faqat qo'shiladigan daftar va undan qayta tiklanadigan qoldiq.

**Uchinchi bo'lib quriladi** — Faza 0 va Faza 2 dan keyin, Faza 1 va 3 dan oldin
(egasining qarori 2026-09-19). Bu yerdagi hech narsa materialga yoki ishlab
chiqarishga muhtoj emas; u iste'mol qiladigan hamma narsa Faza 2 da qurilgan.

---

## 2. Modul chegarasi — nega Faza 3 ixtiyoriy

**Egasining qarori 2026-09-19:** bu tizim faqat tayyor kiyim sotadigan do'konga
ham o'rnatilishi kerak. Bunday do'konda sex ham, tikuv ham, ishlab chiqarish
topshirig'i ham yo'q — va u baribir katalog, ombor, sotuv va kassadan
**yetib bo'lmaydigan birorta imkoniyatsiz** foydalanishi kerak.

Shuning uchun Faza 3 (individual tikuv) — qolganlari ustida turadigan qatlam
emas, **ixtiyoriy modul**. Buni to'rtta qoida saqlaydi:

```
       MODUL (ixtiyoriy)                     YADRO (har doim bor)
   ┌──────────────────────┐             ┌────────────────────────────┐
   │ Ishlab chiqarish     │ ──biladi──▶ │ Katalog · Ombor            │
   │ ProductionOrder      │             │ Sotuv · Kassa              │
   │ CustomerMeasurement  │             │                            │
   └──────────────────────┘             └────────────────────────────┘
                                             modulni bilmaydi
```

1. **Yadrodagi hech bir ustun modulga ko'rsatmaydi.** `orders` da
   `production_order_id` yo'q. Bog'lanish — `production_orders.order_id`,
   nullable, va u modulning o'ziniki.
2. **Yadrodagi buyurtma statusida ishlab chiqarish holatlari yo'q.** Yadro:
   `NEW → CONFIRMED → FULFILLED | CANCELLED`. «Bichildi», «tikilyapti»,
   «tayyor» — bular modulning o'z qatoridagi o'z statusi.
3. **`SalesModule` hech qachon `ProductionModule` ni import qilmaydi.** Ikkisi
   uchrashishi kerak bo'lgan joyda yadro hodisa chiqaradi (`OrderConfirmed`),
   modul uni tinglaydi. Modul yo'q bo'lsa, hech kim tinglamaydi va hech narsa
   buzilmaydi — Laravel'dagi event/listener munosabati, faqat shu yo'nalishda.
4. **O'lchovlar tikuvniki.** `customer_measurements` bu yerda emas, Faza 3 bilan
   keladi. Do'konga hech qachon to'ldirolmaydigan bo'sh jadval berilmasligi
   kerak.

`OrderType.CUSTOM` enum'da qoladi — modul unga tayanadi, yadro esa u bilan hech
narsa qilmaydi: CUSTOM buyurtma — yadro o'zi bajarib bera olmaydigan buyurtma.

---

## 3. Qamrov

**Ichida:** kassa hisoblari, kategoriyali va faqat qo'shiladigan kassa daftari,
kunlik kassa hisoboti, mijozlar (sotuvda ixtiyoriy), READY_MADE turidagi
buyurtmalar, narxlar ro'yxatidan olinadigan qatorlar, to'lovni bir nechta hisob
orasida bo'lish, mavjud ombor daftari orqali chiqim, qaytarish va bularning
hammasi uchun ekranlar.

**Tashqarisida:** qarz va bo'lib to'lash (egasining qarori 2026-09-19 — sotuv
to'liq to'lanadi), fiskal chek va ОФД integratsiyasi (egasining qarori
2026-09-19 — talab qilinmaydi), kassir smenasi (egasining qarori 2026-09-19),
individual buyurtma va o'lchovlar (Faza 3), ta'minotchi qarzi (BUSINESS_PLAN
§12 #3), onlayn buyurtmalar (Faza 6), bildirishnomalar (ular bilan birga
kechiktirildi).

---

## 4. Shu yerda qo'llangan qat'iy qarorlar

| | Qaror | Qabul qilingan oqibat |
|---|---|---|
| S1 | **Sotuv to'liq, o'sha zahoti to'lanadi.** To'lovlar yig'indisi buyurtma summasiga aniq teng bo'lmasa, buyurtma FULFILLED bo'lmaydi | Mijoz qoldig'i yo'q, qarz hisoboti yo'q, «juma kuni beradi» yo'q. Qarz kerak bo'lganda, u hech kim tekshirmaydigan nullable ustun bo'lib emas, alohida rejalashtirilgan o'zgarish bo'lib keladi |
| S2 | **Bir nechta kassa hisobi** — naqd UZS, naqd USD, karta/bank — har biri o'z valyutasi bilan | Har bir pul qatori o'z hisobini aytadi, ya'ni «kassada qancha bor» va «karta orqali qancha tushdi» — bitta daftarga berilgan bitta savol |
| S3 | **To'lov — ikkinchi pul haqiqati emas.** To'lov aynan kassa yozuvi, uning manbasi — buyurtma | Kunlik hisobotdagi pul va buyurtmadagi pul hech qachon farq qila olmaydi, chunki qator bitta |
| S4 | **Kassa daftari faqat qo'shiladi.** Xato qator teskari yozuv bilan bekor qilinadi, tahrirlanmaydi va o'chirilmaydi | Ombor daftaridagi qoida bilan bir xil (§PHASE_2 6). Kechagi hisobot jimgina o'zgarib qololmaydi |
| S5 | **Sotuv narxi narxlar ro'yxatidan olinadi**, sotuv sanasiga qarab; mijoz tomoni narx yubora olmaydi | Arzonroq sotuv **chegirma** bo'lib ifodalanadi — bu hisobot ko'radigan raqam, jimgina boshqacha narx emas |
| S6 | **Tovar mavjud ombor daftari orqali chiqadi**, `SALE` hujjati bo'lib | Qoldiqlar yagona haqiqat bo'lib qoladi; «sotildi, lekin javonda turibdi» holati paydo bo'lolmaydi |
| S7 | **To'lovni bo'lish mumkin** — bir qismi naqd, bir qismi karta — yig'indisi summaga teng bo'lsa bas | Haqiqiy do'kon 200 000 ni naqd, qolganini karta bilan oladi va buning uchun ikkinchi buyurtma to'qib chiqarmaydi |
| S8 | **Mijoz ism bilan emas, telefon bilan aniqlanadi** (egasining qarori 2026-09-29). `name` unikal emas — ikkita «Dilnoza» oddiy hol. `phone` ixtiyoriy, lekin unikal va qanday yozilganidan qat'i nazar bitta xalqaro shaklda saqlanadi (E.164: `+` va mamlakat kodi, istalgan mamlakat): `+998 (90) 123-45-67` → `+998901234567` | Mamlakat kodisiz yozilgan raqam rad etiladi — «istalgan mamlakat» qoidasida uni taxmin qiladigan narsa yo'q. Telefon Faza 6 da emas, hozir hal qilinadi, chunki do'kon bugundan kiritadigan har bir mijoz — keyin sayt akkaunti topishi kerak bo'lgan ma'lumot |
| S9 | **Do'kon saytiga kirish alohida `customer_accounts` jadvalida, `customers` ga 1:1** (egasining qarori 2026-09-29, Faza 6 uchun muhrlandi). `customers` — do'kon egalik qiladigan yozuv: kelib-ketgan xaridor, sotuvchining izohi; akkaunt — xaridor o'zi boshqaradigan kirish ma'lumotlari. Do'kondagi mijozda akkaunt qatori umuman bo'lmaydi | U bilan uchta qoida keladi va Faza 6 loyihasida muhokama qilinmaydi: **(1)** xaridor tokeni **o'z siri** bilan imzolanadi va xodimlarning `JwtAuthGuard` idan hech qachon o'tolmaydi — bugun `/auth/me` va `/auth/sessions` hech qanday rolni tekshirmaydi; **(2)** akkaunt mavjud mijozga faqat telefon **tasdiqlangandan** keyin (SMS kod) bog'lanadi — aks holda birovning raqamini yozgan odam uning xarid tarixini ko'radi; **(3)** akkauntni o'chirish faqat kirish ma'lumotlarini o'chiradi, mijozni va buxgalteriyaga kerak buyurtmalarni hech qachon |
| S10 | **Sotuvning tovarini faqat qaytarish orqali bekor qilish mumkin** (2026-10-03). Ombor `SALE` yoki `RETURN` hujjatini bekor qilmaydi va uning qatorini tuzatmaydi — bu hujjatlar sotuvga tegishli | Bu qoidadan oldin harakatlar ekranidan sotuv hujjatini bekor qilsa, tovar javonga qaytardi, buyurtma va pul esa hamon «sotilgan» deb turardi |
| S11 | **Qaytariladigan pul hisoblanadi, qo'lda yozilmaydi.** Har qaytgan dona uchun to'langan pul qaytadi — qatorning `total` i donalarga bo'linadi; qatorni yopadigan qaytarish esa undan qolganini aniq qaytaradi, shuning uchun to'liq qaytarilgan qator olingan pulni tiyinigacha qaytaradi. Pul sotuv valyutasida qaytadi, to'lovdagidek bir nechta hisob orasida bo'linishi mumkin, qaytarish sanasi esa sotuvdan oldin bo'lolmaydi | 290 000 ga sotilgan uch dona 96 666,67, 96 666,67 va 96 666,66 bo'lib qaytadi — hech qachon uch marta 96 666,67 emas, aks holda hech qachon olinmagan bir tiyin chiqib ketardi |

---

## 5. Ma'lumot modeli

### 5.1 Kassa

**`cash_accounts`** — pul qayerda turadi.

| Ustun | Tur | Izoh |
|---|---|---|
| `id` | serial | |
| `name` | varchar(100) | «Kassa (naqd)», «Karta», «Bank» |
| `currency` | varchar(3) | `UZS` \| `USD` — hisobning o'z valyutasi |
| `is_active` | boolean | yopilgan hisob tarixini saqlaydi |
| `sort_order` | int | ro'yxat tartibi |

**`cash_categories`** — pul nimaga kirdi yoki chiqdi.

| Ustun | Tur | Izoh |
|---|---|---|
| `id` | serial | |
| `name` | varchar(100) | «Sotuv», «Ijara», «Oylik», «Transport» |
| `direction` | varchar(3) | `IN` \| `OUT` — kategoriya bitta tomonga tegishli |
| `is_active` | boolean | |

**`cash_transactions`** — daftar. Bitta qator — bitta fakt va u hech qachon
yangilanmaydi.

| Ustun | Tur | Izoh |
|---|---|---|
| `id` | serial | |
| `number` | varchar(30) unique | `CASH-2026-000001`, `document_counters` dan |
| `account_id` | int | RESTRICT |
| `date` | date | mijoz tomoni yuboradi (D19) |
| `direction` | varchar(3) | `IN` \| `OUT` |
| `amount` | numeric(14,2) | doim musbat; ishorani `direction` olib yuradi |
| `currency` | varchar(3) | hisobning valyutasi, o'qish uchun nusxa |
| `rate` | numeric(14,2) null | valyuta UZS bo'lmasa, o'sha kungi kurs |
| `category_id` | int null | faqat o'tkazmada bo'sh bo'ladi |
| `ref_type` | varchar(20) null | `ORDER` \| `ORDER_RETURN` \| `TRANSFER` \| `MANUAL` |
| `ref_id` | int null | orqasidagi buyurtma yoki qaytarish |
| `transfer_id` | uuid null | bitta o'tkazmaning ikki qatorini bog'laydi |
| `reverses_transaction_id` | int null | bo'sh bo'lmaganda unique — qator bir marta bekor qilinadi |
| `client_ref` | varchar(64) null unique | idempotentlik, ombor hujjatlaridagidek |
| `note` | text null | |
| `created_by` | int | |

**`cash_account_balances`** — hosila, har hisob uchun bitta qator, daftarni
qayta o'ynatib tiklanadi. Qo'lda hech qachon yozilmaydi.

### 5.2 Sotuv

**`customers`** — sotuvda ixtiyoriy.

| Ustun | Tur | Izoh |
|---|---|---|
| `id` | serial | |
| `name` | varchar(150) | unikal emas (S8) |
| `phone` | varchar(16) null unique | E.164, kirishda bir shaklga keltiriladi (S8); ko'p mijozda bo'lmasligi mumkin |
| `note` | text null | |
| `is_active` | boolean | |

**`orders`**

| Ustun | Tur | Izoh |
|---|---|---|
| `id` | serial | |
| `number` | varchar(30) unique | `SALE-2026-000001` |
| `type` | varchar(12) | `READY_MADE` (Faza 3 `CUSTOM` ni qo'shadi) |
| `channel` | varchar(10) | `SHOP` \| `ADMIN` (Faza 6 `ONLINE` ni qo'shadi) |
| `status` | varchar(12) | `NEW` \| `CONFIRMED` \| `FULFILLED` \| `CANCELLED` |
| `date` | date | |
| `customer_id` | int null | kelgan-ketgan xaridorda bo'lmaydi |
| `currency` | varchar(3) | buyurtma yozilgan valyuta |
| `rate` | numeric(14,2) null | valyuta UZS bo'lmasa muzlatiladi |
| `document_id` | int null | tovarni harakatlantirgan `SALE` ombor hujjati |
| `client_ref` | varchar(64) null unique | idempotentlik |
| `note` | text null | |
| `created_by` | int | |

**`order_items`**

| Ustun | Tur | Izoh |
|---|---|---|
| `id` | serial | |
| `order_id` | int | CASCADE |
| `variant_id` | int | RESTRICT |
| `qty` | int | > 0 |
| `price` | numeric(14,2) | bitta dona, `orders.date` ga qarab narxlar ro'yxatidan — `product_prices.price` bilan bir xil ma'no |
| `discount` | numeric(14,2) | ≥ 0, ≤ `price × qty`; standart 0 |
| `total` | numeric(14,2) | `price × qty − discount` |

**Buyurtmaning jami saqlanmaydi** (egasining qarori 2026-09-29). U — `SUM(order_items.total)`, `order_id` indeksi orqali o'qiladi: sotuvdan keyin qatorlar hech qachon o'zgarmaydi, ya'ni saqlangan nusxa ular bilan faqat kelishmay qolishi mumkin. API baribir har bir buyurtmada `total` qaytaradi — hisoblangan, saqlanmagan. Kelajakda buyurtma darajasidagi summa (Faza 6 da yetkazib berish narxi, butun buyurtmaga chegirma) saqlangan jami bo'lib emas, o'z ustuni bo'lib keladi.

**Bitta so'z — butun bazada bitta ma'no** (egasining qarori 2026-09-29): `price` doim sotuv narxidagi bitta dona, `cost` doim tannarx, `total` doim qator yoki uning qatorlaridan hisoblangan yig'indi. `cost` ataylab `order_items` da yo'q — foyda hisoboti sotuv paytidagi tannarxni so'raganda, u aynan shu nom va shu ma'no bilan keladi.

**`order_returns`** — bitta buyurtmadan tovarni bir marta qaytarib olish.

| Ustun | Tur | Izoh |
|---|---|---|
| `id` | serial | |
| `number` | varchar(30) unique | `RETURN-2026-000003` |
| `order_id` | int | RESTRICT, indeksli — buyurtma bir necha qismda qaytarilishi mumkin |
| `date` | date | buyurtma sanasidan oldin emas |
| `document_id` | int null | tovarni javonga qaytargan ombor `RETURN` hujjati |
| `client_ref` | varchar(64) null unique | idempotentlik |
| `note` | text null | |
| `created_by` | int | |

**`order_return_items`**

| Ustun | Tur | Izoh |
|---|---|---|
| `id` | serial | |
| `order_return_id` | int | CASCADE, indeksli |
| `order_item_id` | int | RESTRICT, indeksli — qaytarilayotgan sotuv qatori |
| `qty` | int | > 0; oldingi qaytarishlar bilan birga, qator sotilganidan hech qachon ko'p emas |
| `total` | numeric(14,2) | shu donalar uchun qaytariladigan pul (S11) |

Qaytarish ombor hujjatini va kassadan `OUT` qatorlarini yozadi; asl buyurtmani
hech qachon tahrirlamaydi. Buyurtma kabi, u ham jamini saqlamaydi — u
`SUM(order_return_items.total)`. Qaytarish tekshirilib yozilayotganda buyurtma
qatori qulflanadi: bu qulfsiz oxirgi donani bir vaqtda qaytargan oltita kassirning
hammasi qabul qilingan edi (o'lchangan), chunki har biri birinchisi commit
bo'lmasdan «hali hech narsa qaytarilmagan» deb o'qigan.

---

## 6. Invariant

Faza 2 tovar uchun bitta qoidani isbotladi, bu faza uni pul uchun takrorlaydi:

> Daftar — haqiqat. Har bir qoldiq — uning keshlangan takrori, va tizim keshni
> tashlab yuborib, qaytadan qura olishi shart.

Aniqrog'i:

- `cash_account_balances` — `cash_transactions` ni noldan qayta o'ynatgandagi
  natijaga teng; bu jadvalni bo'shatib, qaytadan qurish orqali tekshiriladi —
  Faza 2 `warehouse_product_balances` uchun shu testni allaqachon yuritadi.
- Tuzatish — yangi qator, tahrir emas. `reverses_transaction_id` bo'sh
  bo'lmaganda unique, ya'ni bitta qator ikki marta bekor qilinmaydi.
- Naqd hisobning qoldig'i manfiy bo'lolmaydi: kassada yo'q pul undan chiqmaydi.
  Bank hisobi uchun bu boshqacha bo'lishi mumkin — **ochiq savol #3**.

---

## 7. Sotuv qadamma-qadam

```
POST /api/orders
  1. tekshirish — variantlar faol, miqdorlar musbat, sanaga narx mavjud
  2. narx       — har qator narxi narxlar ro'yxatidan, hech qachon mijozdan emas
  3. tovar      — mavjud daftar orqali SALE hujjati; javondagidan ko'p tovar
                  chiqarishga ruxsat bermaydi
  4. pul        — har to'lov uchun bitta kassa yozuvi, ref_type = ORDER
  5. yig'indi   — to'lovlar summaga aniq teng bo'lishi shart (S1)
  → beshtasi bitta tranzaksiyada; birortasi yiqilsa, na buyurtma, na harakat,
    na pul qoladi
```

Qaytarish shu uchta yozuvni xuddi shu tartibda va xuddi shu sabab bilan orqaga
qaytaradi: tovar ombor hujjati bilan qaytadi, pul kassadan `OUT` qatori bilan
chiqadi, asl buyurtma esa o'z tarixini saqlaydi.

---

## 8. Valyuta

Faza 2 dagi Money namunasi o'zgarishsiz ko'chadi: summa, uning valyutasi va
yozilgan paytdagi muzlatilgan kurs (`src/shared/money.ts`). Narxi USD bo'lgan,
puli UZS da olingan kiyim uchun kurs buyurtmada saqlanadi — keyinchalik o'sha
`exchange_rates` qatori tuzatilsa ham, kechagi tushum joyidan qimirlamaydi.

Har bir kassa hisobining bitta valyutasi bor, ya'ni USD kassasiga so'm tushirish
yaxlitlash savoli emas — bunday yozuvni yozib bo'lmaydi.

---

## 9. API endpointlari

| Metod | Yo'l | Kim | Vazifasi |
|---|---|---|---|
| GET | `/cash-accounts` | kassani o'qiydiganlar | joriy qoldiqlari bilan ro'yxat |
| POST/PATCH | `/cash-accounts` | kassa muharrirlari | qo'shish, nomini o'zgartirish, o'chirish |
| GET/POST/PATCH | `/cash-categories` | kassa muharrirlari | ma'lumotnoma CRUD |
| GET | `/cash-transactions` | kassani o'qiydiganlar | hisob, sana oralig'i, kategoriya, yo'nalish bo'yicha |
| POST | `/cash-transactions` | kassa muharrirlari | qo'lda kirim yoki chiqim |
| POST | `/cash-transactions/transfer` | kassa muharrirlari | ikki qator, bitta `transfer_id` |
| POST | `/cash-transactions/:id/reverse` | kassa muharrirlari | bitta qatorni bekor qilish |
| GET | `/cash-report/daily` | kassani o'qiydiganlar | hisob bo'yicha: boshlang'ich qoldiq, kategoriyali kirim-chiqim, yakuniy qoldiq |
| GET/POST/PATCH | `/customers` | sotuv | ma'lumotnoma CRUD |
| GET | `/orders` | sotuv | sana, mijoz, status, kanal bo'yicha |
| POST | `/orders` | sotuv | §7 dagi besh qadam, bitta tranzaksiya |
| GET | `/orders/:id` | sotuv | buyurtma, qatorlari va puli |
| POST | `/orders/:id/cancel` | sotuv | faqat `NEW` holatda; bajarilgan buyurtma bekor qilinmaydi, qaytariladi |
| POST | `/orders/:id/returns` | sotuv | qisman yoki to'liq |

Rol to'plamlari mavjud namuna bo'yicha (`*.roles.ts`); matritsaning o'zi
ekranlar qurilganda hal qilinadi (egasining qarori 2026-09-19: hozir emas).

---

## 10. Frontend ekranlari (`apps/admin`)

1. **Sotuv** (`/sales/new`) — ishchi ekran: kiyimni skanerlab yoki qidirib
   topasiz, u narxi bilan qator bo'lib tushadi, miqdor va ixtiyoriy chegirma
   bilan; to'lov paneli summani hisoblar orasida bo'ladi; bitta tugma yozadi.
2. **Sotuvlar ro'yxati** (`/sales`) — kun, mijoz, kanal, summa; qator buyurtmani
   puli va ombor hujjati bilan ochadi.
3. **Qaytarish** (`/sales/:id/return`) — buyurtma qatorlari va miqdor katagi.
4. **Kassa** (`/cash`) — hisoblar va qoldiqlar, pastida daftar; sana,
   kategoriya va yo'nalish bo'yicha filtr.
5. **Kassa yozuvi** — qo'lda kirim/chiqim uchun bitta drawer, o'tkazma uchun
   yana bittasi.
6. **Kunlik hisobot** (`/cash/report`) — bir kun, bitta hisob yoki hammasi:
   boshlang'ich qoldiq, kategoriyali kirim, chiqim, yakuniy qoldiq.
7. **Mijozlar** (`/customers`) — ma'lumotnoma CRUD.

---

## 11. Qabul mezonlari (Definition of Done)

- [x] Sotuv buyurtmani, ombor harakatini va pulni bitta tranzaksiyada yozadi;
      qaysidir qadam yiqilsa, uchtasidan biri ham qolmaydi.
- [x] Javondagidan ko'p tovar sotishga urinish rad etiladi — chiqim hujjati
      ishlatadigan o'sha qo'riqchi bilan.
- [x] Mijoz tomoni narx qo'ya olmaydi: o'z `price` ini yuborgan so'rov rad
      etiladi, saqlangan qator esa o'sha sanadagi narxlar ro'yxatiga mos keladi.
- [x] Yig'indisi summaga teng bo'lmagan to'lovlar rad etiladi (S1), teng bo'lgan
      ikki hisobli bo'linish esa qabul qilinadi (S7).
- [x] Narxi USD bo'lgan, so'mda sotilgan kiyim o'sha kungi kursni muzlatadi;
      keyin kurs qatori tuzatilsa, yozilgan tushum o'zgarmaydi.
- [x] `cash_account_balances` daftarni noldan qayta o'ynatgandagiga teng —
      jadvalni bo'shatib, qaytadan qurib tekshiriladi.
- [x] Kassa qatorini API orqali tahrirlab yoki o'chirib bo'lmaydi; teskari
      yozuv yangi qator yozadi va bitta qator ikki marta bekor qilinmaydi.
- [x] Kassa hisobi noldan pastga tusholmaydi.
- [x] Qaytarish tovarni joyiga qaytaradi va pulni chiqaradi, sotilganidan ko'pini
      qaytarib bo'lmaydi.
- [x] Kunlik hisobotdagi yakuniy qoldiq o'sha kundagi hisob qoldig'iga teng —
      ikki xil yo'l bilan hisoblanib solishtiriladi.
- [ ] Ishlab chiqarish moduli yo'q bo'lganda bu fazadagi har bir ekran to'liq
      ishlaydi va birorta yo'l, tugma yoki filtr unga ishora qilmaydi.

---

## 12. Ochiq savollar

| # | Savol | Qachon hal qilinadi |
|---|---|---|
| 1 | ~~**Chegirma shakli.**~~ **2026-09-24 da hal qilindi: qator darajasida.** Har qatorning o'z `discount` i bor; «hammasiga 10 %» ni interfeys har qatorga qo'llaydi. Buyurtma darajasidagi chegirma keyin o'z ustuni bo'lib kelishi mumkin | ~~sotuv ekrani qurilishidan oldin~~ hal qilindi |
| 2 | **Narxi yo'q variant.** Ombori bor, lekin narx qatori yo'q kiyimni bugun umuman sotib bo'lmaydi. Sotuvni rad etamizmi yoki sotuvchi narx yozsin va u narx qatorini ham yozsinmi? | do'konda birinchi marta uchraganda |
| 3 | **Naqd bo'lmagan hisob manfiyga tusha oladimi?** Kassa tusholmaydi, bank hisobi esa, ehtimol, tushishi mumkin | bank hisobi haqiqatda ishlatilganda |
| 4 | **Kassani sanash.** Tovarda sanash hujjati bor va u farqni yozadi; pulda hali bunday narsa yo'q, ya'ni kassada 50 000 kam chiqsa, uni yozadigan joy yo'q | birinchi haqiqiy farqdan keyin |
| 5 | **Bir nechta do'kon.** Tizimni boshqa do'konlarga berish filial savolini ochadi: dastlab har filialga bitta kassa hisobi yetadi, ombor esa yetmaydi — `warehouse_product_balances` faqat variant bo'yicha kalitlangan | ikkinchi nuqta paydo bo'lganda, undan oldin emas |
| 6 | **Bildirishnomalar** (Telegram, panel ichida) dastlabki Faza 5 ning bir qismi edi va individual buyurtmalar bilan birga kechiktirildi — do'kondagi sotuvda xabar beradigan narsa yo'q | xabar beradigan narsa paydo bo'lganda |

---

## 13. Qurilish tartibi

1. **Kassa hisoblari va kategoriyalari** — ma'lumotnoma CRUD, hali daftarsiz. *(bajarildi)*
2. **Kassa daftari** — qo'lda kirim/chiqim, teskari yozuv, o'tkazma, hosila
   qoldiqlar va qayta o'ynatish testi. O'zi alohida ishlatishga yaroqli: ega
   pulning kirim-chiqimini shu zahoti yozib bora boshlaydi. *(bajarildi)*
3. **Mijozlar** — ma'lumotnoma CRUD. *(bajarildi)*
4. **Buyurtmalar** — §7 dagi besh qadam, ombor daftariga `SALE` hujjat turi
   qo'shiladi. *(bajarildi)*
5. **Qaytarish.** *(bajarildi — `RETURN` hujjat turi va S10–S11 bilan)*
6. **Ekranlar** — avval kassa (u sotuvsiz ham foydali), keyin sotuv ekrani.
7. **Kunlik hisobot.** *(bajarildi — ekranlardan oldin qurildi, egasining qarori 2026-09-24)*

1–2-qadamlar alohida yetkazib berishga arziydi: faqat pul kirim-chiqimini
yozadigan sex ham bugun javob berolmaydigan savolga javob bera boshlaydi.
